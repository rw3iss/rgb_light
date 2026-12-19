import { Injectable, computed, inject, signal } from '@angular/core';
import { DemoSimulator } from './demo-simulator.service';
import { LiveService } from './live.service';
import type { DeviceView } from './models';
import type { DeviceConfig, DeviceInfo, DeviceState, KnownDevice, LocalServerMsg, Scene, Schedule, StatePatch, TimeSet, WifiSet } from './shared';
import { BleTransport } from './transport/ble-transport.service';
import type { DeviceTransport, PanelButton } from './transport/device-transport';
import { HttpTransport } from './transport/http-transport.service';

/**
 * Signal store of every tank the UI knows about (server-discovered, demo-simulated or BLE).
 * All device commands go through here; it picks the transport from the device's source.
 */
@Injectable({ providedIn: 'root' })
export class DeviceStore {
	private readonly http = inject(HttpTransport);
	private readonly demo = inject(DemoSimulator);
	private readonly ble = inject(BleTransport);
	private readonly live = inject(LiveService);

	private readonly map = signal<Record<string, DeviceView>>({});
	/** All known tanks, sorted by name. */
	readonly devices = computed(() => Object.values(this.map()).sort((a, b) => a.name.localeCompare(b.name)));
	/**
	 * Recent user patches per device. Live states that arrive within HOLD_MS of a user change
	 * were usually produced before the device applied it, so the patch is re-applied on top
	 * (otherwise sliders / switches would jump back for a moment).
	 */
	private holds = new Map<string, { patch: StatePatch; until: number }>();
	/** Last command error (shown as a toast by the shell). */
	readonly lastError = signal<{ message: string; at: number } | null>(null);

	constructor() {
		this.live.handler = (m) => this.onServerMsg(m);
		this.demo.listener = (id, st) => this.setState(id, st);
		this.ble.listener = (id, st, info) => this.onBle(id, st, info);
	}

	device(id: string): DeviceView | undefined {
		return this.map()[id];
	}

	/** Signal-friendly lookup. */
	deviceSignal(id: () => string | null) {
		return computed(() => {
			const k = id();
			return k ? this.map()[k] : undefined;
		});
	}

	private transport(id: string): DeviceTransport {
		const src = this.map()[id]?.source;
		return src === 'demo' ? this.demo : src === 'ble' ? this.ble : this.http;
	}

	private update(id: string, fn: (v: DeviceView) => DeviceView): void {
		this.map.update((m) => (m[id] ? { ...m, [id]: fn(m[id]) } : m));
	}

	/** Merge a known-device list (keeps loaded state / config / schedule). Devices from `source` not in the list are removed. */
	setKnown(list: KnownDevice[], viewSource?: DeviceView['source']): void {
		this.map.update((m) => {
			const next: Record<string, DeviceView> = {};
			for (const [id, v] of Object.entries(m)) {
				const fromThisFeed = viewSource ? v.source === viewSource : v.source !== 'demo' && v.source !== 'ble';
				if (!fromThisFeed) next[id] = v;
			}
			for (const k of list) {
				const prev = m[k.id];
				next[k.id] = {
					id: k.id,
					name: k.info?.name || k.name || prev?.name || k.id,
					url: k.url,
					source: viewSource ?? k.source,
					online: k.online,
					info: k.info ?? prev?.info ?? null,
					state: prev?.state ?? null,
					config: prev?.config ?? null,
					scenes: prev?.scenes ?? null,
					schedule: prev?.schedule ?? null,
					stateAt: prev?.stateAt ?? 0,
				};
			}
			return next;
		});
	}

	removeSource(source: DeviceView['source']): void {
		this.map.update((m) => Object.fromEntries(Object.entries(m).filter(([, v]) => v.source !== source)));
	}

	private onServerMsg(msg: LocalServerMsg): void {
		if (msg.type === 'devices') this.setKnown(msg.data);
		else if (msg.type === 'deviceState') this.setState(msg.id, msg.data);
		else if (msg.type === 'deviceOnline') this.update(msg.id, (v) => ({ ...v, online: msg.online }));
	}

	private onBle(id: string, st: DeviceState | null, info: DeviceInfo): void {
		if (!this.map()[id]) {
			this.map.update((m) => ({
				...m,
				[id]: { id, name: info.name, url: 'ble://' + id, source: 'ble', online: true, info, state: null, config: null, schedule: null, scenes: null, stateAt: 0 },
			}));
		}
		if (st) this.setState(id, st);
		else this.update(id, (v) => ({ ...v, online: false }));
	}

	setState(id: string, state: DeviceState, now = Date.now()): void {
		const h = this.holds.get(id);
		if (h && now < h.until) state = optimistic(state, h.patch);
		else if (h) this.holds.delete(id);
		this.update(id, (v) => ({ ...v, state, stateAt: now, online: true }));
	}

	private hold(id: string, p: StatePatch, now = Date.now()): void {
		const prev = this.holds.get(id);
		const base = prev && now < prev.until ? prev.patch : {};
		this.holds.set(id, { patch: mergePatch(base, p), until: now + HOLD_MS });
	}

	/** Load config + schedule for a device (cached unless force). */
	async ensureDetails(id: string, force = false): Promise<void> {
		const v = this.map()[id];
		if (!v) return;
		const t = this.transport(id);
		const jobs: Promise<unknown>[] = [];
		if (force || !v.config) jobs.push(t.getConfig(id).then((config) => this.update(id, (x) => ({ ...x, config }))));
		if (force || !v.schedule)
			jobs.push(
				t
					.getSchedule(id)
					.then((schedule) => this.update(id, (x) => ({ ...x, schedule })))
					.catch((e) => {
						if (t.kind !== 'ble') throw e;
					}),
			);
		if (force || !v.scenes) jobs.push(t.getScenes(id).then((scenes) => this.update(id, (x) => ({ ...x, scenes }))).catch(() => this.update(id, (x) => ({ ...x, scenes: [] }))));
		try {
			await Promise.all(jobs);
		} catch (e) {
			this.fail(e);
			throw e;
		}
	}

	/** Optimistic state patch. */
	async patchState(id: string, p: StatePatch): Promise<void> {
		// previews are driven by the device (simTod) — never hold them locally
		if (p.preview === undefined) this.hold(id, p);
		this.update(id, (v) => (v.state ? { ...v, state: optimistic(v.state, p) } : v));
		try {
			const st = await this.transport(id).patchState(id, p);
			if (st) this.setState(id, st);
		} catch (e) {
			this.holds.delete(id);
			this.fail(e);
			throw e;
		}
	}

	async putSchedule(id: string, s: Schedule): Promise<void> {
		await this.run(() => this.transport(id).putSchedule(id, s));
		this.update(id, (v) => ({ ...v, schedule: structuredClone(s) }));
	}

	async putScenes(id: string, scenes: Scene[]): Promise<void> {
		await this.run(() => this.transport(id).putScenes(id, scenes));
		this.update(id, (v) => ({ ...v, scenes: structuredClone(scenes) }));
	}

	async putConfig(id: string, c: DeviceConfig): Promise<void> {
		const saved = await this.run(() => this.transport(id).putConfig(id, c));
		this.update(id, (v) => ({ ...v, config: saved ?? c, name: (saved ?? c).name || v.name }));
	}

	async setTime(id: string, t: TimeSet): Promise<void> {
		const info = await this.run(() => this.transport(id).setTime(id, t));
		if (info) this.update(id, (v) => (v.state ? { ...v, state: { ...v.state, time: info } } : v));
	}

	async setWifi(id: string, w: WifiSet): Promise<void> {
		await this.run(() => this.transport(id).setWifi(id, w));
	}

	/** Whether the device has a simulated front panel (demo tanks and server simulators). */
	hasVirtualPanel(id: string): boolean {
		const v = this.map()[id];
		return !!v && (v.source === 'demo' || v.source === 'sim' || v.info?.model === 'aqualight-sim');
	}

	async pressButton(id: string, button: PanelButton, long = false): Promise<void> {
		const t = this.transport(id);
		if (!t.pressButton) throw new Error('This device has no simulated panel');
		this.holds.delete(id); // the panel press is the newest change
		const st = await this.run(() => t.pressButton!(id, button, long));
		if (st) this.setState(id, st);
	}

	async identify(id: string): Promise<void> {
		await this.run(() => this.transport(id).identify(id));
	}

	private async run<T>(fn: () => Promise<T>): Promise<T> {
		try {
			return await fn();
		} catch (e) {
			this.fail(e);
			throw e;
		}
	}

	private fail(e: unknown): void {
		this.lastError.set({ message: e instanceof Error ? e.message : String(e), at: Date.now() });
	}
}

/** How long a user change wins over incoming live states (ms). */
export const HOLD_MS = 1000;

/** Combine two patches (later wins; static entries merge per strip). */
export function mergePatch(a: StatePatch, b: StatePatch): StatePatch {
	const out: StatePatch = { ...a, ...b };
	if (a.static && b.static) {
		const m = new Map(a.static.map((x) => [x.strip, x]));
		for (const x of b.static) m.set(x.strip, x);
		out.static = [...m.values()];
	}
	// an explicit mode after a scene / static choice replaces it, and vice versa
	if (b.mode !== undefined && b.mode !== 'static') {
		delete out.scene;
		if (!b.static) delete out.static;
	}
	if (b.scene !== undefined) delete out.static;
	return out;
}

/** Apply a patch locally so controls feel instant (the next live state replaces it). */
export function optimistic(s: DeviceState, p: StatePatch): DeviceState {
	const next: DeviceState = { ...s };
	if (p.power !== undefined) next.power = p.power;
	if (p.master !== undefined) next.master = p.master;
	if (p.effectsEnabled !== undefined) next.effectsEnabled = p.effectsEnabled;
	if (p.effectsLevel !== undefined) next.effectsLevel = p.effectsLevel;
	if (p.staticEffect !== undefined) next.staticEffect = p.staticEffect;
	if (p.static !== undefined) {
		const st = [...s.static];
		for (const x of p.static) {
			const k = st.findIndex((y) => y.strip === x.strip);
			if (k >= 0) st[k] = x;
			else st.push(x);
		}
		next.static = st;
		if (p.mode === undefined && s.mode !== 'off') next.mode = 'static';
	}
	if (p.mode !== undefined) next.mode = p.mode;
	if (p.scene !== undefined) {
		next.sceneIndex = p.scene;
		next.mode = 'static';
	} else if (p.static !== undefined) next.sceneIndex = -1;
	next.lastChange = 'app';
	return next;
}
