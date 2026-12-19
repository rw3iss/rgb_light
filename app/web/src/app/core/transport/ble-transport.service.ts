import { Injectable, signal } from '@angular/core';
import {
	type ClientMsg,
	type Color,
	type DeviceConfig,
	type DeviceInfo,
	type DeviceState,
	EFFECT_NONE,
	type Mode,
	type RadioRequest,
	type Scene,
	type Schedule,
	type StatePatch,
	type TimeInfo,
	type TimeSet,
	type WifiSet,
	defaultConfig,
} from '../shared';
import type { DeviceTransport, RadioResult } from './device-transport';

// docs/PROTOCOL.md "BLE (GATT)"
export const BLE_SERVICE = '6e0a0001-7a3b-4c8e-9f1d-a9c0ffee0001';
export const BLE_CMD = '6e0a0002-7a3b-4c8e-9f1d-a9c0ffee0001';
export const BLE_STATE = '6e0a0003-7a3b-4c8e-9f1d-a9c0ffee0001';
export const BLE_INFO = '6e0a0004-7a3b-4c8e-9f1d-a9c0ffee0001';
const CHUNK = 400;

// ---- minimal Web Bluetooth typings (not in lib.dom)
interface BleCharacteristic extends EventTarget {
	value?: DataView;
	readValue(): Promise<DataView>;
	writeValueWithResponse(v: BufferSource): Promise<void>;
	startNotifications(): Promise<BleCharacteristic>;
}
interface BleService {
	getCharacteristic(uuid: string): Promise<BleCharacteristic>;
}
interface BleServer {
	connected: boolean;
	getPrimaryService(uuid: string): Promise<BleService>;
	disconnect(): void;
}
interface BleDevice extends EventTarget {
	id: string;
	name?: string;
	gatt?: { connect(): Promise<BleServer> };
}
interface BluetoothApi {
	requestDevice(opts: { filters: ({ services: string[] } | { namePrefix: string })[]; optionalServices?: string[] }): Promise<BleDevice>;
}

/** Compact state on the `state` characteristic. */
export interface BleCompactState {
	p: 0 | 1;
	m: Mode;
	b: number;
	e: 0 | 1;
	tod: number;
	c: number[][];
}

/** Expand the compact BLE state into a DeviceState (fields BLE doesn't carry get neutral defaults). */
export function expandCompactState(s: BleCompactState, prev: DeviceState | null): DeviceState {
	const toColor = (a: number[]): Color => ({ r: a[0] ?? 0, g: a[1] ?? 0, b: a[2] ?? 0, w: a[3] ?? 0, ww: a[4] ?? 0 });
	return {
		power: !!s.p,
		mode: s.m,
		master: s.b,
		effectsEnabled: !!s.e,
		effectsLevel: prev?.effectsLevel ?? 1,
		static: prev?.static ?? [],
		staticEffect: prev?.staticEffect ?? { ...EFFECT_NONE },
		preview: prev?.preview ?? null,
		time: { epoch: Math.floor(Date.now() / 1000), tz: prev?.time.tz ?? '', tod: s.tod, valid: true, source: 'rtc' },
		strips: s.c.map((a, id) => ({ id, current: toColor(a), target: toColor(a), duty: [] })),
		modules: prev?.modules ?? [],
		powerW: prev?.powerW ?? 0,
		limitScale: 1,
		scheduleName: prev?.scheduleName ?? '',
		sceneIndex: prev?.sceneIndex ?? -1,
		lastChange: prev?.lastChange ?? 'boot',
		rssi: null,
		uptimeS: 0,
	};
}

/** Split a JSON body into chunked "put" messages (≤ 400 chars each). */
export function chunkPut(path: string, body: unknown): { type: 'put'; path: string; seq: number; last: boolean; chunk: string }[] {
	const json = JSON.stringify(body);
	const out = [];
	for (let i = 0, seq = 0; i < json.length || seq === 0; i += CHUNK, seq++)
		out.push({ type: 'put' as const, path, seq, last: i + CHUNK >= json.length, chunk: json.slice(i, i + CHUNK) });
	return out;
}

interface Link {
	device: BleDevice;
	server: BleServer;
	cmd: BleCharacteristic;
	state: BleCharacteristic;
	info: DeviceInfo;
	config: DeviceConfig;
	schedule: Schedule | null;
	scenes: Scene[];
	last: DeviceState | null;
}

/**
 * Web Bluetooth transport (Chrome / Edge, secure context). Connects to the AquaLight GATT
 * service, reads info, subscribes to state notifications and writes ClientMsg JSON to `cmd`.
 * BLE has no read for config / schedule: config falls back to a default sized from the state,
 * and the last schedule written in this session is remembered.
 */
@Injectable({ providedIn: 'root' })
export class BleTransport implements DeviceTransport {
	readonly kind = 'ble' as const;
	private links = new Map<string, Link>();
	readonly connectedIds = signal<string[]>([]);
	/** Set by DeviceStore. */
	listener: ((id: string, state: DeviceState | null, info: DeviceInfo) => void) | null = null;

	static supported(): boolean {
		return typeof navigator !== 'undefined' && 'bluetooth' in navigator;
	}

	/** Show the browser's device chooser, connect and subscribe. Returns the device info. */
	async connect(): Promise<DeviceInfo> {
		const bt = (navigator as unknown as { bluetooth?: BluetoothApi }).bluetooth;
		if (!bt) throw new Error('Web Bluetooth is not available in this browser (use Chrome or Edge).');
		const device = await bt.requestDevice({ filters: [{ services: [BLE_SERVICE] }, { namePrefix: 'AquaLight-' }], optionalServices: [BLE_SERVICE] });
		if (!device.gatt) throw new Error('Device has no GATT server');
		const server = await device.gatt.connect();
		const svc = await server.getPrimaryService(BLE_SERVICE);
		const [cmd, state, infoCh] = await Promise.all([svc.getCharacteristic(BLE_CMD), svc.getCharacteristic(BLE_STATE), svc.getCharacteristic(BLE_INFO)]);
		const info = JSON.parse(new TextDecoder().decode(await infoCh.readValue())) as DeviceInfo;
		const link: Link = { device, server, cmd, state, info, config: defaultConfig(info.name), schedule: null, scenes: [], last: null };
		this.links.set(info.id, link);
		state.addEventListener('characteristicvaluechanged', () => this.onState(link));
		await state.startNotifications();
		try {
			link.state.value = await state.readValue();
			this.onState(link);
		} catch {
			/* first notify will arrive */
		}
		device.addEventListener('gattserverdisconnected', () => {
			this.links.delete(info.id);
			this.connectedIds.set([...this.links.keys()]);
			this.listener?.(info.id, null, info);
		});
		this.connectedIds.set([...this.links.keys()]);
		this.listener?.(info.id, link.last, info);
		return info;
	}

	disconnect(id: string): void {
		this.links.get(id)?.server.disconnect();
	}

	private onState(link: Link): void {
		const v = link.state.value;
		if (!v) return;
		try {
			const compact = JSON.parse(new TextDecoder().decode(v)) as BleCompactState;
			link.last = expandCompactState(compact, link.last);
			if (link.config.strips.length < compact.c.length) link.config = defaultConfig(link.info.name);
			this.listener?.(link.info.id, link.last, link.info);
		} catch {
			/* partial / malformed notification */
		}
	}

	private link(id: string): Link {
		const l = this.links.get(id);
		if (!l) throw new Error('Bluetooth device not connected');
		return l;
	}

	private async send(id: string, msg: ClientMsg | Record<string, unknown>): Promise<void> {
		await this.link(id).cmd.writeValueWithResponse(new TextEncoder().encode(JSON.stringify(msg)));
	}

	private async put(id: string, path: string, body: unknown): Promise<void> {
		for (const m of chunkPut(path, body)) await this.send(id, m);
	}

	// ---- DeviceTransport
	async getInfo(id: string): Promise<DeviceInfo> {
		return this.link(id).info;
	}
	async getConfig(id: string): Promise<DeviceConfig> {
		return structuredClone(this.link(id).config);
	}
	async putConfig(id: string, cfg: DeviceConfig): Promise<DeviceConfig> {
		await this.put(id, '/api/config', cfg);
		this.link(id).config = structuredClone(cfg);
		return cfg;
	}
	async getSchedule(id: string): Promise<Schedule> {
		const s = this.link(id).schedule;
		if (!s) throw new Error('Schedules cannot be read over Bluetooth; publish one to replace it.');
		return structuredClone(s);
	}
	async putSchedule(id: string, s: Schedule): Promise<void> {
		await this.put(id, '/api/schedule', s);
		this.link(id).schedule = structuredClone(s);
	}
	async getScenes(id: string): Promise<Scene[]> {
		return structuredClone(this.link(id).scenes);
	}
	async putScenes(id: string, scenes: Scene[]): Promise<void> {
		await this.put(id, '/api/scenes', scenes);
		this.link(id).scenes = structuredClone(scenes);
	}
	async patchState(id: string, p: StatePatch): Promise<DeviceState | null> {
		await this.send(id, { type: 'state', data: p });
		return null;
	}
	async setTime(id: string, t: TimeSet): Promise<TimeInfo | null> {
		await this.send(id, { type: 'time', data: t });
		return null;
	}
	async setWifi(id: string, w: WifiSet): Promise<void> {
		await this.send(id, { type: 'wifi', data: w });
	}
	async identify(id: string): Promise<void> {
		await this.send(id, { type: 'identify' });
	}
	/** `{"type":"radio",op,min?}` on `cmd`: this is how a phone wakes a sleeping tank's Wi-Fi. */
	async radio(id: string, req: RadioRequest): Promise<RadioResult> {
		await this.send(id, { type: 'radio', ...req });
		return { ok: true, via: 'ble' };
	}
}
