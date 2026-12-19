/**
 * Known devices: discovery results, manual entries and simulators, keyed by DeviceInfo.id.
 * Health-checks every device (GET /api/info) every 10 s, keeps a LiveLink open to each
 * online device, and persists non-simulated devices to <home>/devices.json.
 */
import { EventEmitter } from 'node:events';
import { join } from 'node:path';
import type { DeviceInfo, DeviceState, KnownDevice } from '@aqualight/shared';
import { logger } from '../log';
import { readJson, writeJsonAtomic } from '../util/fs';
import { fetchJson, normalizeBaseUrl } from '../util/http';
import { LiveLink } from './live';

const HEALTH_MS = 10_000;
const INFO_TIMEOUT_MS = 3000;
const log = logger('devices');

export interface RegistryEvents {
	devices: [KnownDevice[]];
	online: [string, boolean];
	state: [string, DeviceState];
	event: [string, { event: string; detail: string }];
}

export function isDeviceInfo(v: unknown): v is DeviceInfo {
	const o = v as Partial<DeviceInfo> | null;
	return !!o && typeof o === 'object' && typeof o.id === 'string' && o.id.length > 0 && o.id.length <= 64 && typeof o.name === 'string';
}

export async function fetchInfo(url: string, timeoutMs = INFO_TIMEOUT_MS): Promise<DeviceInfo> {
	const info = await fetchJson<unknown>(`${url}/api/info`, { timeoutMs });
	if (!isDeviceInfo(info)) throw new Error(`not an AquaLight device: ${url}`);
	return info;
}

export class DeviceRegistry extends EventEmitter<RegistryEvents> {
	private devices = new Map<string, KnownDevice>();
	private links = new Map<string, LiveLink>();
	private states = new Map<string, DeviceState>();
	private healthTimer: NodeJS.Timeout | null = null;
	private checking = false;
	private file: string;

	constructor(home: string) {
		super();
		this.file = join(home, 'devices.json');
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

	async load(): Promise<void> {
		try {
			const saved = (await readJson<KnownDevice[]>(this.file)) ?? [];
			for (const d of saved) {
				if (!d || typeof d.id !== 'string' || typeof d.url !== 'string' || d.source === 'sim') continue;
				this.devices.set(d.id, { ...d, online: false });
			}
			if (this.devices.size) log.info(`loaded ${this.devices.size} known device(s)`);
		} catch (err) {
			log.warn(`could not read ${this.file}: ${(err as Error).message}`);
		}
	}

	private async save(): Promise<void> {
		const persist = this.list().filter((d) => d.source !== 'sim');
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
		this.healthTimer = setInterval(() => void this.checkAll(), HEALTH_MS);
	}

	stop(): void {
		if (this.healthTimer) clearInterval(this.healthTimer);
		this.healthTimer = null;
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
		};
		this.devices.set(dev.id, dev);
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
		log.info(`forgot "${dev.name}" (${id})`);
		this.emit('devices', this.list());
		void this.save();
		return true;
	}

	/** Health-check every device now. */
	async checkAll(): Promise<void> {
		if (this.checking) return;
		this.checking = true;
		try {
			await Promise.all([...this.devices.values()].map((d) => this.check(d.id)));
		} finally {
			this.checking = false;
		}
	}

	private async check(id: string): Promise<void> {
		const dev = this.devices.get(id);
		if (!dev) return;
		try {
			const info = await fetchInfo(dev.url);
			const cur = this.devices.get(id);
			if (!cur) return;
			if (info.id !== id) throw new Error(`different device (${info.id}) now answers at ${dev.url}`);
			const renamed = cur.name !== info.name;
			cur.info = info;
			cur.name = info.name || cur.name;
			cur.lastSeen = Date.now();
			if (!cur.online) this.setOnline(id, true);
			else if (renamed) this.emit('devices', this.list());
			this.ensureLink(cur);
		} catch {
			if (this.devices.get(id)?.online) this.setOnline(id, false);
		}
	}

	private setOnline(id: string, online: boolean, notifyList = true): void {
		const dev = this.devices.get(id);
		if (!dev) return;
		dev.online = online;
		log.info(`"${dev.name}" (${id}) is ${online ? 'online' : 'offline'}`);
		if (!online) {
			this.links.get(id)?.stop();
			this.links.delete(id);
		}
		this.emit('online', id, online);
		if (notifyList) this.emit('devices', this.list());
	}

	private ensureLink(dev: KnownDevice): void {
		if (!dev.online || this.links.has(dev.id)) return;
		const link = new LiveLink(dev.url, {
			state: (s) => {
				const cur = this.devices.get(dev.id);
				if (!cur) return;
				cur.lastSeen = Date.now();
				this.states.set(dev.id, s);
				this.emit('state', dev.id, s);
			},
			event: (e) => this.emit('event', dev.id, { event: e.event, detail: e.detail }),
		});
		this.links.set(dev.id, link);
		link.start();
	}
}
