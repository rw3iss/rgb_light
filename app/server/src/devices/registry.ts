/**
 * Known devices: discovery results, manual entries and simulators, keyed by DeviceInfo.id.
 *
 * - Health check (GET /api/info): every 10 s while the live socket is down, every 60 s while it is up,
 *   every 60 s for asleep devices.
 * - A LiveLink per online device; its `subscribe` follows the UI views (view.ts).
 * - Radio policy (docs/PROTOCOL.md "Radio"): a device whose last info says radio.mode !== 'wifi' and that
 *   stops answering is **asleep** (online false, asleep true), not broken: its last state is kept, no polling.
 *   wake() brings it back through the BLE bridge; devices without info.radio (old firmware) keep the
 *   old online / offline behavior.
 * - BLE bridge (optional): sets bleSeen (presence only: advertisements carry no status) and wakes tanks.
 * - Non-simulated devices persist to <home>/devices.json.
 */
import { EventEmitter } from 'node:events';
import { join } from 'node:path';
import type { DeviceInfo, DeviceState, KnownDevice, RadioRequest, RadioStatus } from '@aqualight/shared';
import { bleNameForMac } from '../ble/gatt';
import type { BleBridge, BleSeen } from '../ble/bridge';
import { logger } from '../log';
import { readJson, writeJsonAtomic } from '../util/fs';
import { fetchJson, normalizeBaseUrl } from '../util/http';
import { LiveLink } from './live';
import { NO_VIEW, sameView, subscriptionFor, type ViewState } from './view';

const INFO_TIMEOUT_MS = 3000;
const BLE_SEEN_MS = 120_000;
const log = logger('devices');

export interface RegistryOptions {
	/** Health check period while the live socket is down (ms). */
	healthMs?: number;
	/** Health check period for asleep devices and devices with an open live socket (ms). */
	slowHealthMs?: number;
	/** How long wake() waits for a woken device to answer GET /api/info (ms). */
	wakeWaitMs?: number;
	/** Interval between GET /api/info tries while waiting (ms). */
	wakePollMs?: number;
	/** Minimum time between automatic wakes of an open, asleep tank (ms). */
	autoWakeMs?: number;
}

export interface RegistryEvents {
	devices: [KnownDevice[]];
	online: [string, boolean];
	state: [string, DeviceState];
	event: [string, { event: string; detail: string }];
}

export interface WakeResult {
	ok: true;
	via: 'ble' | 'wifi';
	radio?: RadioStatus;
}

/** wake() failure: HTTP status + JSON body for the API. */
export class WakeError extends Error {
	constructor(
		public status: number,
		public body: { error: string; detail?: string },
	) {
		super(body.detail ?? body.error);
	}
}

export const WAKE_HINT = 'Wake it by holding POWER + MODE for 3 s on the hood, or connect to it over Bluetooth from the app.';

export function isDeviceInfo(v: unknown): v is DeviceInfo {
	const o = v as Partial<DeviceInfo> | null;
	return !!o && typeof o === 'object' && typeof o.id === 'string' && o.id.length > 0 && o.id.length <= 64 && typeof o.name === 'string';
}

export async function fetchInfo(url: string, timeoutMs = INFO_TIMEOUT_MS): Promise<DeviceInfo> {
	const info = await fetchJson<unknown>(`${url}/api/info`, { timeoutMs });
	if (!isDeviceInfo(info)) throw new Error(`not an AquaLight device: ${url}`);
	return info;
}

/** Wi-Fi sleeps by policy (radio mode 'ble' / 'off'). Old firmware (no info.radio) never does. */
export function sleepsWifi(dev: KnownDevice | undefined): boolean {
	const mode = dev?.info?.radio?.mode;
	return !!mode && mode !== 'wifi';
}

export class DeviceRegistry extends EventEmitter<RegistryEvents> {
	private devices = new Map<string, KnownDevice>();
	private links = new Map<string, LiveLink>();
	private states = new Map<string, DeviceState>();
	private lastCheck = new Map<string, number>();
	private healthTimer: NodeJS.Timeout | null = null;
	private bleTimer: NodeJS.Timeout | null = null;
	private checking = new Map<string, Promise<boolean>>();
	private file: string;
	private view: ViewState = NO_VIEW;
	private bridge: BleBridge | null = null;
	private waking = new Map<string, Promise<WakeResult>>();
	private autoWokeAt = new Map<string, number>();
	private o: Required<RegistryOptions>;

	constructor(home: string, opts: RegistryOptions = {}) {
		super();
		this.file = join(home, 'devices.json');
		this.o = { healthMs: 10_000, slowHealthMs: 60_000, wakeWaitMs: 20_000, wakePollMs: 1000, autoWakeMs: 30_000, ...opts };
	}

	list(): KnownDevice[] {
		return [...this.devices.values()].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
	}

	get(id: string): KnownDevice | undefined {
		return this.devices.get(id);
	}

	latestState(id: string): DeviceState | undefined {
		return this.states.get(id);
	}

	linkMode(id: string): string {
		return this.links.get(id)?.mode ?? 'stopped';
	}

	/** Subscription last sent to the device (null = none / no socket). */
	linkSubscription(id: string): { hz: number; awake: boolean } | null {
		return this.links.get(id)?.subscription ?? null;
	}

	get currentView(): ViewState {
		return this.view;
	}

	get bleBridge(): BleBridge | null {
		return this.bridge;
	}

	async load(): Promise<void> {
		try {
			const saved = (await readJson<KnownDevice[]>(this.file)) ?? [];
			for (const d of saved) {
				if (!d || typeof d.id !== 'string' || typeof d.url !== 'string' || d.source === 'sim') continue;
				this.devices.set(d.id, { ...d, online: false, asleep: false, bleSeen: false });
			}
			if (this.devices.size) log.info(`loaded ${this.devices.size} known device(s)`);
		} catch (err) {
			log.warn(`could not read ${this.file}: ${(err as Error).message}`);
		}
	}

	private async save(): Promise<void> {
		const persist = this.list()
			.filter((d) => d.source !== 'sim')
			.map(({ asleep: _a, bleSeen: _b, ...d }) => d);
		try {
			await writeJsonAtomic(this.file, persist);
		} catch (err) {
			log.error('could not save devices.json', err);
		}
	}

	/** Start health checks (runs one at once) and live links for devices already online. */
	start(): void {
		if (this.healthTimer) return;
		void this.checkAll();
		this.healthTimer = setInterval(() => void this.checkDue(), Math.min(this.o.healthMs, 5000));
	}

	stop(): void {
		if (this.healthTimer) clearInterval(this.healthTimer);
		this.healthTimer = null;
		if (this.bleTimer) clearInterval(this.bleTimer);
		this.bleTimer = null;
		for (const t of this.touchTimers.values()) clearTimeout(t);
		this.touchTimers.clear();
		this.bridge?.off('seen', this.onSeen);
		for (const link of this.links.values()) link.stop();
		this.links.clear();
	}

	/**
	 * Add or refresh a device found at `url`. Fetches /api/info unless `info` is given.
	 * Returns the device, or throws if it is not reachable / not an AquaLight device.
	 */
	async add(url: string, source: KnownDevice['source'], info?: DeviceInfo): Promise<KnownDevice> {
		const base = normalizeBaseUrl(url);
		const di = info ?? (await fetchInfo(base));
		const prev = this.devices.get(di.id);
		const dev: KnownDevice = {
			id: di.id,
			name: di.name || prev?.name || di.id,
			url: prev?.source === 'sim' && source !== 'sim' ? prev.url : base,
			source: prev && source !== 'manual' ? prev.source : source,
			online: true,
			lastSeen: Date.now(),
			info: di,
			asleep: false,
			bleSeen: prev?.bleSeen ?? false,
		};
		this.devices.set(dev.id, dev);
		this.lastCheck.set(dev.id, Date.now());
		if (!prev) log.info(`found "${dev.name}" (${dev.id}) at ${dev.url} via ${source}`);
		else if (prev.url !== dev.url) log.info(`"${dev.name}" (${dev.id}) moved ${prev.url} -> ${dev.url}`);
		if (prev && prev.url !== dev.url) {
			this.links.get(dev.id)?.stop();
			this.links.delete(dev.id);
		}
		const changed = !prev || prev.url !== dev.url || prev.name !== dev.name || prev.source !== dev.source || !prev.online;
		if (prev && !prev.online) this.setOnline(dev.id, true, false);
		this.ensureLink(dev);
		if (changed) {
			this.emit('devices', this.list());
			if (dev.source !== 'sim') void this.save();
		}
		return dev;
	}

	/** Forget a device. Returns false if unknown. */
	remove(id: string): boolean {
		const dev = this.devices.get(id);
		if (!dev) return false;
		this.links.get(id)?.stop();
		this.links.delete(id);
		this.devices.delete(id);
		this.states.delete(id);
		this.lastCheck.delete(id);
		log.info(`forgot "${dev.name}" (${id})`);
		this.emit('devices', this.list());
		void this.save();
		return true;
	}

	/** Health-check every device now. */
	async checkAll(): Promise<void> {
		await Promise.all([...this.devices.keys()].map((id) => this.check(id)));
	}

	/** Health-check the devices whose period is up (see the file comment). */
	private async checkDue(): Promise<void> {
		const now = Date.now();
		const due = [...this.devices.values()].filter((d) => {
			const slow = d.asleep || this.links.get(d.id)?.mode === 'ws';
			return now - (this.lastCheck.get(d.id) ?? 0) >= (slow ? this.o.slowHealthMs : this.o.healthMs) - 250;
		});
		await Promise.all(due.map((d) => this.check(d.id)));
	}

	/** Health-check one device (concurrent calls share one request). Resolves true if it answered. */
	check(id: string): Promise<boolean> {
		let p = this.checking.get(id);
		if (!p) {
			p = this.doCheck(id).finally(() => this.checking.delete(id));
			this.checking.set(id, p);
		}
		return p;
	}

	private async doCheck(id: string): Promise<boolean> {
		const dev = this.devices.get(id);
		if (!dev) return false;
		this.lastCheck.set(id, Date.now());
		try {
			const info = await fetchInfo(dev.url);
			const cur = this.devices.get(id);
			if (!cur) return false;
			if (info.id !== id) throw new Error(`different device (${info.id}) now answers at ${dev.url}`);
			this.applyInfo(cur, info);
			if (!cur.online) this.setOnline(id, true);
			this.ensureLink(cur);
			return true;
		} catch {
			const cur = this.devices.get(id);
			if (!cur) return false;
			if (sleepsWifi(cur)) {
				if (!cur.asleep) this.setOnline(id, false, true, true);
			} else if (cur.online) this.setOnline(id, false);
			return false;
		}
	}

	private touchTimers = new Map<string, NodeJS.Timeout>();

	/**
	 * A command reached the device (proxy): its wake window restarted. Refresh info once, debounced,
	 * so `devices` carries the new radio.sleepInS (the device sends no event for that).
	 */
	touched(id: string): void {
		if (!sleepsWifi(this.devices.get(id)) || this.touchTimers.has(id)) return;
		const t = setTimeout(() => {
			this.touchTimers.delete(id);
			void this.check(id);
		}, 1000);
		t.unref();
		this.touchTimers.set(id, t);
	}

	private applyInfo(cur: KnownDevice, info: DeviceInfo): void {
		const renamed = cur.name !== info.name && !!info.name;
		const radioChanged = JSON.stringify(radioKey(cur.info)) !== JSON.stringify(radioKey(info));
		cur.info = info;
		cur.name = info.name || cur.name;
		cur.lastSeen = Date.now();
		this.links.get(cur.id)?.subscribe(subscriptionFor(cur.id, info, this.view));
		if ((renamed || radioChanged) && cur.online) this.emit('devices', this.list());
	}

	private setOnline(id: string, online: boolean, notifyList = true, asleep = false): void {
		const dev = this.devices.get(id);
		if (!dev) return;
		const wasOnline = dev.online;
		dev.online = online;
		dev.asleep = !online && asleep;
		// the last info was fetched while awake; asleep means Wi-Fi off and no sleep pending
		if (dev.asleep && dev.info?.radio) dev.info = { ...dev.info, radio: { ...dev.info.radio, wifi: 'off', sleepInS: -1, wake: 'none', apClients: 0 } };
		log.info(`"${dev.name}" (${id}) is ${online ? 'online' : dev.asleep ? 'asleep (Wi-Fi off by its radio policy)' : 'offline'}`);
		if (!online) {
			this.links.get(id)?.stop();
			this.links.delete(id);
		}
		if (wasOnline !== online) this.emit('online', id, online);
		if (notifyList) this.emit('devices', this.list());
		if (online) this.autoWokeAt.delete(id);
		else if (dev.asleep) this.maybeAutoWake(id);
	}

	private ensureLink(dev: KnownDevice): void {
		if (!dev.online || this.links.has(dev.id)) return;
		const id = dev.id;
		const link = new LiveLink(dev.url, {
			state: (s) => {
				const cur = this.devices.get(id);
				if (!cur) return;
				cur.lastSeen = Date.now();
				this.setState(id, s);
			},
			event: (e) => {
				this.emit('event', id, { event: e.event, detail: e.detail });
				// name / radio policy / wake window may have changed: refresh info (-> `devices` if info.radio changed)
				if (e.event === 'config' || e.event === 'radio') void this.check(id);
			},
			info: (info) => {
				const cur = this.devices.get(id);
				if (cur && info.id === id) this.applyInfo(cur, info);
			},
			// a tank whose Wi-Fi sleeps: check once now (-> asleep) instead of polling it
			down: () => {
				if (sleepsWifi(this.devices.get(id))) void this.check(id);
			},
			pollWhenDown: () => !sleepsWifi(this.devices.get(id)),
		});
		link.subscribe(subscriptionFor(id, dev.info, this.view));
		this.links.set(id, link);
		link.start();
	}

	private setState(id: string, s: DeviceState): void {
		this.states.set(id, s);
		this.emit('state', id, s);
	}

	// ------------------------------------------------------------ UI views -> subscriptions
	/** Aggregate UI view (ui-ws.ts). Re-sends subscriptions and wakes open, asleep tanks. */
	setView(view: ViewState): void {
		if (sameView(view, this.view)) return;
		this.view = view;
		for (const [id, link] of this.links) link.subscribe(subscriptionFor(id, this.devices.get(id)?.info, view));
		if (view.visible) for (const id of view.open) this.maybeAutoWake(id);
	}

	private maybeAutoWake(id: string): void {
		const dev = this.devices.get(id);
		if (!dev?.asleep || !this.view.visible || !this.view.open.has(id) || this.waking.has(id)) return;
		const name = bleNameForMac(dev.info?.mac);
		if (!name || !this.bridge?.has(name)) return;
		const last = this.autoWokeAt.get(id) ?? 0;
		if (Date.now() - last < this.o.autoWakeMs) return;
		this.autoWokeAt.set(id, Date.now());
		log.info(`waking "${dev.name}" (${id}): its page is open`);
		this.wake(id).catch((err: Error) => log.warn(`auto-wake of "${dev.name}" failed: ${err.message}`));
	}

	// ------------------------------------------------------------ wake
	/**
	 * POST /api/devices/:id/wake. Online: forwards {op, min} to the device's POST /api/radio.
	 * Asleep / unreachable: BLE bridge `cmd` write, then (op 'wake') waits until GET /api/info answers.
	 * Throws WakeError (404 unknown, 502 unreachable without radio policy, 503 asleep).
	 */
	async wake(id: string, req: RadioRequest = { op: 'wake' }): Promise<WakeResult> {
		const dev = this.devices.get(id);
		if (!dev) throw new WakeError(404, { error: `unknown device: ${id}` });
		if (dev.online) {
			try {
				const radio = await fetchJson<RadioStatus>(`${dev.url}/api/radio`, {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify(req),
					timeoutMs: 5000,
				});
				return { ok: true, via: 'wifi', radio };
			} catch (err) {
				if (!sleepsWifi(dev) || (await this.check(id))) {
					throw new WakeError(502, { error: `device ${dev.name} unreachable: ${(err as Error).message}` });
				}
			}
		}
		if (!sleepsWifi(dev) && !dev.asleep) throw new WakeError(502, { error: `device offline: ${dev.name}` });
		if (req.op !== 'wake') return this.wakeBle(dev, req);
		let p = this.waking.get(id);
		if (!p) {
			p = this.wakeBle(dev, req).finally(() => this.waking.delete(id));
			this.waking.set(id, p);
		}
		return p;
	}

	/** Detail text for a 503 "asleep" answer. */
	asleepDetail(dev: KnownDevice, why?: string): string {
		const mode = dev.info?.radio?.mode ?? 'ble';
		const name = bleNameForMac(dev.info?.mac);
		const b = this.bridge;
		const bridge = why
			? why
			: !b || !b.enabled
				? `This server has no Bluetooth bridge (${b ? b.reason : 'disabled'}).`
				: !name || !b.has(name)
					? `This server does not see ${name ?? 'it'} over Bluetooth.`
					: '';
		return `${dev.name} is asleep: its Wi-Fi is off to save power (radio mode "${mode}"). ${bridge} ${WAKE_HINT}`.replace(/\s+/g, ' ').trim();
	}

	private async wakeBle(dev: KnownDevice, req: RadioRequest): Promise<WakeResult> {
		const name = bleNameForMac(dev.info?.mac);
		const b = this.bridge;
		if (!b?.enabled || !name || !b.has(name)) throw new WakeError(503, { error: 'asleep', detail: this.asleepDetail(dev) });
		try {
			await b.wake(name, req);
		} catch (err) {
			throw new WakeError(503, { error: 'asleep', detail: this.asleepDetail(dev, `Bluetooth wake failed (${(err as Error).message}).`) });
		}
		if (req.op !== 'wake') return { ok: true, via: 'ble' };
		log.info(`woke "${dev.name}" (${dev.id}) over Bluetooth; waiting for Wi-Fi`);
		const deadline = Date.now() + this.o.wakeWaitMs;
		for (;;) {
			if (await this.check(dev.id)) return { ok: true, via: 'ble', radio: this.devices.get(dev.id)?.info?.radio };
			if (Date.now() + this.o.wakePollMs > deadline) break;
			await new Promise((r) => setTimeout(r, this.o.wakePollMs));
		}
		const s = Math.round(this.o.wakeWaitMs / 1000);
		throw new WakeError(503, {
			error: 'asleep',
			detail: this.asleepDetail(dev, `It got the wake command over Bluetooth but did not answer on Wi-Fi within ${s} s (check its Wi-Fi settings).`),
		});
	}

	// ------------------------------------------------------------ BLE bridge
	/** Use `bridge` for bleSeen, advertised state of asleep tanks, and wakes. */
	attachBridge(bridge: BleBridge | null): void {
		this.bridge?.off('seen', this.onSeen);
		this.bridge = bridge;
		if (this.bleTimer) clearInterval(this.bleTimer);
		this.bleTimer = null;
		if (!bridge) return;
		bridge.on('seen', this.onSeen);
		this.bleTimer = setInterval(() => this.refreshBle(), 15_000);
		this.bleTimer.unref();
	}

	private deviceForBle(name: string): KnownDevice | undefined {
		for (const d of this.devices.values()) if (bleNameForMac(d.info?.mac) === name) return d;
		return undefined;
	}

	/** bleSeen = seen in the last 2 min; retry auto-wakes. */
	private refreshBle(): void {
		const cutoff = Date.now() - BLE_SEEN_MS;
		const seen = new Set((this.bridge?.seen() ?? []).filter((s) => s.lastSeen >= cutoff).map((s) => s.name));
		let changed = false;
		for (const d of this.devices.values()) {
			const name = bleNameForMac(d.info?.mac);
			const now = !!name && seen.has(name);
			if (!!d.bleSeen !== now) {
				d.bleSeen = now;
				changed = true;
			}
			if (d.asleep) this.maybeAutoWake(d.id);
		}
		if (changed) this.emit('devices', this.list());
	}

	private onSeen = (s: BleSeen): void => {
		const dev = this.deviceForBle(s.name);
		if (!dev) return;
		if (!dev.bleSeen) {
			dev.bleSeen = true;
			this.emit('devices', this.list());
		}
		this.maybeAutoWake(dev.id);
	};
}

/** The RadioStatus fields the UI shows (incl. the sleep countdown, compared at 5 s resolution). */
function radioKey(info: DeviceInfo | null | undefined) {
	const r = info?.radio;
	return r ? [r.mode, r.network, r.wifi, r.ble, r.wake, r.sleepInS < 0 ? -1 : Math.round(r.sleepInS / 5)] : null;
}
