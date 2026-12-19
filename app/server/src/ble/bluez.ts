/**
 * BLE bridge over BlueZ (Linux) using the optional `node-ble` package (D-Bus, no native code, no root).
 * Scans for AquaLight advertisements (presence only: no status in them, no connections), and connects only
 * to wake a tank (or read the compact state).
 *
 * BlueZ discovery is an active scan: every scan request makes each tank send a scan response. So the
 * bridge does not scan all the time — it scans in bursts (SCAN_BURST_MS every SCAN_PERIOD_MS), reading
 * BlueZ's device cache every POLL_MS during a burst; a tank found in a burst counts as seen for 2 min
 * (bleSeen). Before a wake connection, if the tank is not in BlueZ's cache, it runs a short on-demand scan.
 * After a GATT session it removes the (unpaired) tank from BlueZ's cache again. Fails soft: on non-Linux, without node-ble, without an adapter, or without D-Bus
 * permission it logs one line and stays disabled.
 */
import { EventEmitter } from 'node:events';
import type { RadioRequest } from '@aqualight/shared';
import { logger } from '../log';
import { BLE_CMD_UUID, BLE_SERVICE_UUID, BLE_STATE_UUID, isAquaLightName, parseCompactState, type CompactState } from './gatt';
import type { BleBridge, BleBridgeEvents, BleSeen } from './bridge';

const log = logger('ble');
const POLL_MS = 2000;
const SCAN_BURST_MS = 10_000;
const SCAN_PERIOD_MS = 100_000;
const SEEN_MS = 120_000;
/** On-demand scan before a wake, when the tank is not in BlueZ's cache. */
const SCAN_FOR_MS = 12_000;
/** Re-read the name of non-AquaLight devices this often (the name arrives in the scan response). */
const NAME_RETRY_MS = 15_000;
const OP_TIMEOUT_MS = 10_000;
/** Adapter missing or powered off: try again this often (Bluetooth may be switched on later). */
const RETRY_MS = 60_000;

// ---- the slice of node-ble we use (see node_modules/node-ble/src/index.d.ts)
interface NbCharacteristic {
	readValue(offset?: number): Promise<Buffer>;
	writeValue(buffer: Buffer): Promise<void>;
}
interface NbService {
	getCharacteristic(uuid: string): Promise<NbCharacteristic>;
}
interface NbGattServer {
	getPrimaryService(uuid: string): Promise<NbService>;
}
interface NbDevice {
	getName(): Promise<string>;
	getRSSI(): Promise<string | number>;
	isPaired(): Promise<boolean | string>;
	connect(): Promise<void>;
	disconnect(): Promise<void>;
	gatt(): Promise<NbGattServer>;
}
interface NbAdapter {
	isPowered(): Promise<boolean>;
	isDiscovering(): Promise<boolean>;
	startDiscovery(): Promise<void>;
	stopDiscovery(): Promise<void>;
	devices(): Promise<string[]>;
	getDevice(address: string): Promise<NbDevice>;
}
/** node-ble internals used to remove a device from BlueZ's cache (Adapter1.RemoveDevice); optional. */
interface NbAdapterInternals {
	adapter?: string;
	helper?: { callMethod(name: string, ...args: unknown[]): Promise<unknown> };
}
interface NbSession {
	bluetooth: { defaultAdapter(): Promise<NbAdapter>; dbus?: { on?(ev: 'error', cb: (err: Error) => void): void } };
	destroy(): void;
}
export type NodeBle = { createBluetooth(): NbSession };

export interface BluezOptions {
	/** Load node-ble (tests inject a fake). */
	load?: () => Promise<NodeBle>;
	scanBurstMs?: number;
	scanPeriodMs?: number;
	pollMs?: number;
	scanForMs?: number;
}

interface Entry {
	device: NbDevice;
	name: string | null;
	nameCheckedAt: number;
}

function withTimeout<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
	let timer: NodeJS.Timeout;
	return Promise.race([
		p.finally(() => clearTimeout(timer)),
		new Promise<never>((_, reject) => {
			timer = setTimeout(() => reject(new Error(`${what} timed out after ${ms} ms`)), ms);
		}),
	]);
}


export class BluezBridge extends EventEmitter<BleBridgeEvents> implements BleBridge {
	readonly kind = 'bluez';
	private t: Required<Omit<BluezOptions, 'load'>>;

	constructor(private opts: BluezOptions = {}) {
		super();
		this.t = { scanBurstMs: SCAN_BURST_MS, scanPeriodMs: SCAN_PERIOD_MS, pollMs: POLL_MS, scanForMs: SCAN_FOR_MS, ...opts };
	}
	private session: NbSession | null = null;
	private adapter: NbAdapter | null = null;
	private ownDiscovery = false;
	/** Active scan users (burst, on-demand scans); discovery runs while > 0. */
	private scanHolds = 0;
	private burstTimer: NodeJS.Timeout | null = null;
	private running = false;
	private why = 'not started';
	private byAddr = new Map<string, Entry>();
	private found = new Map<string, BleSeen>();
	private lock: Promise<unknown> = Promise.resolve();
	private stopped = false;
	private retryTimer: NodeJS.Timeout | null = null;
	private warned = '';

	get enabled(): boolean {
		return this.running;
	}

	get reason(): string {
		return this.running ? 'ok' : this.why;
	}

	private disable(why: string, retry = false): void {
		this.why = why;
		if (this.warned !== why) log.warn(`BLE bridge disabled: ${why}${retry ? ' (retrying every minute)' : ''}`);
		this.warned = why;
		if (retry && !this.stopped) {
			this.retryTimer = setTimeout(() => {
				this.retryTimer = null;
				void this.start();
			}, RETRY_MS);
			this.retryTimer.unref();
		}
	}

	async start(): Promise<void> {
		this.stopped = false;
		if (this.running || this.session || this.retryTimer) return;
		if (process.platform !== 'linux') return this.disable(`BlueZ is Linux-only (platform ${process.platform})`);
		let mod: NodeBle;
		try {
			const m = (this.opts.load ? await this.opts.load() : await import('node-ble' as string)) as NodeBle & { default?: NodeBle };
			mod = typeof m.createBluetooth === 'function' ? m : (m.default as NodeBle);
		} catch {
			return this.disable('the optional package node-ble is not installed');
		}
		try {
			const session = mod.createBluetooth();
			this.session = session;
			session.bluetooth.dbus?.on?.('error', (err) => {
				if (this.running) log.warn(`D-Bus error: ${err.message}`);
			});
			const adapter = await withTimeout(session.bluetooth.defaultAdapter(), 5000, 'finding the Bluetooth adapter');
			if (!(await adapter.isPowered())) throw new Error('the Bluetooth adapter is powered off');
			this.adapter = adapter;
			await adapter.devices(); // D-Bus access check before we report success
		} catch (err) {
			const msg = (err as Error).message || String(err);
			this.cleanup();
			const denied = /AccessDenied|not allowed|permission/i.test(msg);
			const hint = denied ? ' (D-Bus policy: allow this user to talk to org.bluez, see README)' : '';
			return this.disable(`${msg}${hint}`, !denied);
		}
		if (this.stopped) {
			await this.stop();
			return;
		}
		this.running = true;
		this.warned = '';
		log.info(`BLE bridge ready (BlueZ): scanning ${this.t.scanBurstMs / 1000} s every ${this.t.scanPeriodMs / 1000} s`);
		void this.burst();
	}

	/** Hold an active scan (start BlueZ discovery on the first hold; another client's discovery is reused). */
	private async holdScan(): Promise<void> {
		this.scanHolds++;
		const a = this.adapter;
		if (!a) return;
		try {
			if (!(await a.isDiscovering())) {
				await a.startDiscovery();
				this.ownDiscovery = true;
			}
		} catch (err) {
			log.warn(`could not start scanning: ${(err as Error).message}`);
		}
	}

	/** Release a hold; stops discovery when the last hold ends and we started it. */
	private async releaseScan(): Promise<void> {
		this.scanHolds = Math.max(0, this.scanHolds - 1);
		if (this.scanHolds || !this.ownDiscovery || !this.adapter) return;
		this.ownDiscovery = false;
		const a = this.adapter;
		await withTimeout(
			a.isDiscovering().then((d) => (d ? a.stopDiscovery() : undefined)),
			3000,
			'stopping discovery',
		).catch(() => undefined);
	}

	/** One scan burst, then schedule the next one. */
	private async burst(): Promise<void> {
		if (!this.running) return;
		await this.holdScan();
		try {
			const end = Date.now() + this.t.scanBurstMs;
			while (this.running && Date.now() < end) {
				await this.poll().catch((err) => log.warn(`scan failed: ${(err as Error).message}`));
				await new Promise((r) => setTimeout(r, Math.min(this.t.pollMs, Math.max(0, end - Date.now()))));
			}
		} finally {
			await this.releaseScan();
		}
		if (!this.running) return;
		this.burstTimer = setTimeout(() => void this.burst(), Math.max(0, this.t.scanPeriodMs - this.t.scanBurstMs));
		this.burstTimer.unref();
	}

	/** On-demand scan until `name` is in BlueZ's cache (or the time is up). */
	private async scanFor(name: string): Promise<void> {
		await this.holdScan();
		try {
			const end = Date.now() + this.t.scanForMs;
			while (this.running && Date.now() < end) {
				await this.poll().catch(() => undefined);
				const s = this.found.get(name);
				if (s && this.byAddr.has(s.address)) return;
				await new Promise((r) => setTimeout(r, Math.min(1000, this.t.pollMs)));
			}
		} finally {
			await this.releaseScan();
		}
	}

	private async poll(): Promise<void> {
		const a = this.adapter;
		if (!a || !this.running) return;
		const addrs = new Set(await a.devices());
		const present = new Set(this.byAddr.keys());
		for (const addr of this.byAddr.keys()) if (!addrs.has(addr)) this.byAddr.delete(addr);
		const now = Date.now();
		for (const addr of addrs) {
			let e = this.byAddr.get(addr);
			if (!e) {
				try {
					e = { device: await a.getDevice(addr), name: null, nameCheckedAt: 0 };
				} catch {
					continue;
				}
				this.byAddr.set(addr, e);
			}
			if (!e.name) {
				if (now - e.nameCheckedAt < NAME_RETRY_MS) continue;
				e.nameCheckedAt = now;
				const name = await e.device.getName().catch(() => '');
				if (!isAquaLightName(name)) continue;
				e.name = name;
			}
			const rssi = Number(await e.device.getRSSI().catch(() => NaN));
			const prev = this.found.get(e.name);
			const seen: BleSeen = { name: e.name, address: addr, rssi: Number.isFinite(rssi) ? rssi : null, lastSeen: now };
			this.found.set(e.name, seen);
			if (!prev || !present.has(prev.address)) this.emit('seen', { ...seen });
		}
	}

	seen(): BleSeen[] {
		const cutoff = Date.now() - SEEN_MS;
		return [...this.found.values()].filter((s) => s.lastSeen >= cutoff).map((s) => ({ ...s }));
	}

	/** Seen in a scan in the last 2 min (a wake scans again first if BlueZ dropped it). */
	has(name: string): boolean {
		const s = this.found.get(name);
		return this.running && !!s && s.lastSeen >= Date.now() - SEEN_MS;
	}

	/** One GATT session at a time: connect, run `fn` on the AquaLight service, disconnect. */
	private withService<T>(name: string, fn: (svc: NbService) => Promise<T>): Promise<T> {
		const run = async () => {
			const cached = this.found.get(name);
			if (this.running && (!cached || !(await this.inCache(cached.address)))) await this.scanFor(name);
			const s = this.found.get(name);
			const e = s && this.byAddr.get(s.address);
			if (!this.running || !s || !e) throw new Error(`${name} not found in a Bluetooth scan`);
			await withTimeout(e.device.connect(), OP_TIMEOUT_MS, `connecting to ${name}`);
			try {
				const gatt = await withTimeout(e.device.gatt(), OP_TIMEOUT_MS, `reading ${name} services`);
				return await withTimeout(
					gatt.getPrimaryService(BLE_SERVICE_UUID).then(fn),
					OP_TIMEOUT_MS,
					`talking to ${name}`,
				);
			} finally {
				await e.device.disconnect().catch(() => undefined);
				await this.forget(s.address, e.device);
			}
		};
		const p = this.lock.then(run, run);
		this.lock = p.catch(() => undefined);
		return p;
	}

	wake(name: string, req: RadioRequest = { op: 'wake' }): Promise<void> {
		return this.withService(name, async (svc) => {
			const cmd = await svc.getCharacteristic(BLE_CMD_UUID);
			await cmd.writeValue(Buffer.from(JSON.stringify({ type: 'radio', ...req })));
		});
	}

	readCompactState(name: string): Promise<CompactState> {
		return this.withService(name, async (svc) => {
			const ch = await svc.getCharacteristic(BLE_STATE_UUID);
			const st = parseCompactState(JSON.parse((await ch.readValue()).toString('utf8')));
			if (!st) throw new Error(`${name}: malformed compact state`);
			return st;
		});
	}

	private async inCache(address: string): Promise<boolean> {
		try {
			return !!this.adapter && (await this.adapter.devices()).includes(address) && this.byAddr.has(address);
		} catch {
			return false;
		}
	}

	/** Connecting made the device permanent in BlueZ's cache; remove it again (unless paired) so presence keeps meaning "advertising now". */
	private async forget(address: string, device: NbDevice): Promise<void> {
		const a = this.adapter as (NbAdapter & NbAdapterInternals) | null;
		if (!a?.helper || !a.adapter) return;
		try {
			const paired = await device.isPaired();
			if (paired === true || paired === 'true') return;
			await a.helper.callMethod('RemoveDevice', `/org/bluez/${a.adapter}/dev_${address.replace(/:/g, '_').toUpperCase()}`);
			this.byAddr.delete(address);
		} catch {
			// keep it; presence then lasts until BlueZ drops it
		}
	}

	async stop(): Promise<void> {
		const wasRunning = this.running;
		this.stopped = true;
		this.running = false;
		if (this.retryTimer) clearTimeout(this.retryTimer);
		this.retryTimer = null;
		this.why = 'stopped';
		if (this.burstTimer) clearTimeout(this.burstTimer);
		this.burstTimer = null;
		this.scanHolds = 0;
		if (this.ownDiscovery && this.adapter) {
			await withTimeout(
				this.adapter.isDiscovering().then((d) => (d ? this.adapter?.stopDiscovery() : undefined)),
				3000,
				'stopping discovery',
			).catch(() => undefined);
		}
		this.cleanup();
		if (wasRunning) log.info('BLE bridge stopped');
	}

	private cleanup(): void {
		this.ownDiscovery = false;
		this.adapter = null;
		this.byAddr.clear();
		try {
			this.session?.destroy();
		} catch {
			// already closed
		}
		this.session = null;
	}
}

