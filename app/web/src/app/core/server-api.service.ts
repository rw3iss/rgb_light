import { Injectable, inject } from '@angular/core';
import { SettingsService } from './settings.service';
import type { RadioResult } from './transport/device-transport';
import type {
	DeviceConfig,
	DeviceInfo,
	DeviceState,
	KnownDevice,
	RadioRequest,
	Scene,
	Schedule,
	StatePatch,
	TimeInfo,
	TimeSet,
	WifiSet,
} from './shared';

export class ApiError extends Error {
	constructor(
		message: string,
		readonly status: number,
		/** Server error code (`{"error": code}`), e.g. 'asleep'. */
		readonly code = '',
	) {
		super(message);
	}
}

/** Shown when the server answers 503 {"error":"asleep"} without a detail. */
export const ASLEEP_MESSAGE = 'This tank is asleep and could not be woken. Use Wake, or the panel (POWER + MODE 3 s).';

/**
 * Proxy requests can wake an asleep tank first (BLE bridge, up to 20 s), so they get a longer timeout.
 * `POST /wake` waits until the tank is reachable.
 */
export const PROXY_TIMEOUT_MS = 25000;
export const WAKE_TIMEOUT_MS = 35000;

/** Thin typed client for the local server REST API (docs/PROTOCOL.md, "Local server API"). */
@Injectable({ providedIn: 'root' })
export class ServerApi {
	private readonly settings = inject(SettingsService);

	url(path: string): string {
		return this.settings.baseUrl() + path;
	}

	/** ws(s):// URL of the server live stream. */
	wsUrl(): string {
		const base = this.settings.baseUrl();
		if (base) return base.replace(/^http/, 'ws') + '/ws';
		const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
		return `${proto}//${location.host}/ws`;
	}

	async request<T>(method: string, path: string, body?: unknown, timeoutMs = 8000): Promise<T> {
		const ctl = new AbortController();
		const timer = setTimeout(() => ctl.abort(), timeoutMs);
		try {
			const res = await fetch(this.url(path), {
				method,
				headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
				body: body !== undefined ? JSON.stringify(body) : undefined,
				signal: ctl.signal,
			});
			const text = await res.text();
			const data = text ? (JSON.parse(text) as unknown) : null;
			if (!res.ok) {
				const body = data && typeof data === 'object' ? (data as { error?: unknown; detail?: unknown }) : {};
				const code = body.error !== undefined ? String(body.error) : '';
				if (res.status === 503 && code === 'asleep') throw new ApiError(body.detail ? String(body.detail) : ASLEEP_MESSAGE, 503, code);
				throw new ApiError(code || res.statusText || `HTTP ${res.status}`, res.status, code);
			}
			return data as T;
		} catch (e) {
			if (e instanceof ApiError) throw e;
			throw new ApiError(e instanceof Error ? e.message : String(e), 0);
		} finally {
			clearTimeout(timer);
		}
	}

	// ---- server
	listDevices(timeoutMs?: number): Promise<KnownDevice[]> {
		return this.request('GET', '/api/devices', undefined, timeoutMs);
	}
	addDevice(url: string): Promise<KnownDevice> {
		return this.request('POST', '/api/devices', { url });
	}
	forgetDevice(id: string): Promise<unknown> {
		return this.request('DELETE', `/api/devices/${encodeURIComponent(id)}`);
	}
	discover(): Promise<unknown> {
		return this.request('POST', '/api/discover', undefined, 15000);
	}

	// ---- store
	storeList(collection: string): Promise<unknown> {
		return this.request('GET', `/api/store/${encodeURIComponent(collection)}`);
	}
	storePut(collection: string, key: string, value: unknown): Promise<unknown> {
		return this.request('PUT', `/api/store/${encodeURIComponent(collection)}/${encodeURIComponent(key)}`, value);
	}

	// ---- device proxy
	private dev(id: string, path: string): string {
		return `/api/devices/${encodeURIComponent(id)}/api/${path}`;
	}
	private proxy<T>(method: string, id: string, path: string, body?: unknown): Promise<T> {
		return this.request(method, this.dev(id, path), body, PROXY_TIMEOUT_MS);
	}
	/** Wake / hotspot / sleep a tank; works on asleep tanks (server BLE bridge). */
	wake(id: string, req: RadioRequest): Promise<RadioResult> {
		return this.request('POST', `/api/devices/${encodeURIComponent(id)}/wake`, req, WAKE_TIMEOUT_MS);
	}
	getInfo(id: string): Promise<DeviceInfo> {
		return this.request('GET', this.dev(id, 'info'));
	}
	getState(id: string): Promise<DeviceState> {
		return this.request('GET', this.dev(id, 'state'));
	}
	postState(id: string, patch: StatePatch): Promise<DeviceState> {
		return this.proxy('POST', id, 'state', patch);
	}
	getConfig(id: string): Promise<DeviceConfig> {
		return this.proxy('GET', id, 'config');
	}
	putConfig(id: string, cfg: DeviceConfig): Promise<DeviceConfig> {
		return this.proxy('PUT', id, 'config', cfg);
	}
	getSchedule(id: string): Promise<Schedule> {
		return this.proxy('GET', id, 'schedule');
	}
	putSchedule(id: string, s: Schedule): Promise<{ ok: boolean; bytes: number }> {
		return this.proxy('PUT', id, 'schedule', s);
	}
	getScenes(id: string): Promise<Scene[]> {
		return this.proxy('GET', id, 'scenes');
	}
	putScenes(id: string, scenes: Scene[]): Promise<{ ok: boolean }> {
		return this.proxy('PUT', id, 'scenes', scenes);
	}
	/** Sim-only: press a simulated front-panel button. */
	simButton(id: string, button: string, long: boolean): Promise<DeviceState> {
		return this.request('POST', `/api/devices/${encodeURIComponent(id)}/sim/button`, { button, long });
	}
	getTime(id: string): Promise<TimeInfo> {
		return this.proxy('GET', id, 'time');
	}
	postTime(id: string, t: TimeSet): Promise<TimeInfo> {
		return this.proxy('POST', id, 'time', t);
	}
	postWifi(id: string, w: WifiSet): Promise<{ ok: boolean }> {
		return this.proxy('POST', id, 'wifi', w);
	}
	identify(id: string): Promise<{ ok: boolean }> {
		return this.proxy('POST', id, 'identify');
	}
}
