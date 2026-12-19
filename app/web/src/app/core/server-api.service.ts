import { Injectable, inject } from '@angular/core';
import { SettingsService } from './settings.service';
import type {
	DeviceConfig,
	DeviceInfo,
	DeviceState,
	KnownDevice,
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
	) {
		super(message);
	}
}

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
				const msg = data && typeof data === 'object' && 'error' in data ? String((data as { error: unknown }).error) : res.statusText;
				throw new ApiError(msg || `HTTP ${res.status}`, res.status);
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
	getInfo(id: string): Promise<DeviceInfo> {
		return this.request('GET', this.dev(id, 'info'));
	}
	getState(id: string): Promise<DeviceState> {
		return this.request('GET', this.dev(id, 'state'));
	}
	postState(id: string, patch: StatePatch): Promise<DeviceState> {
		return this.request('POST', this.dev(id, 'state'), patch);
	}
	getConfig(id: string): Promise<DeviceConfig> {
		return this.request('GET', this.dev(id, 'config'));
	}
	putConfig(id: string, cfg: DeviceConfig): Promise<DeviceConfig> {
		return this.request('PUT', this.dev(id, 'config'), cfg);
	}
	getSchedule(id: string): Promise<Schedule> {
		return this.request('GET', this.dev(id, 'schedule'));
	}
	putSchedule(id: string, s: Schedule): Promise<{ ok: boolean; bytes: number }> {
		return this.request('PUT', this.dev(id, 'schedule'), s);
	}
	getScenes(id: string): Promise<Scene[]> {
		return this.request('GET', this.dev(id, 'scenes'));
	}
	putScenes(id: string, scenes: Scene[]): Promise<{ ok: boolean }> {
		return this.request('PUT', this.dev(id, 'scenes'), scenes);
	}
	/** Sim-only: press a simulated front-panel button. */
	simButton(id: string, button: string, long: boolean): Promise<DeviceState> {
		return this.request('POST', `/api/devices/${encodeURIComponent(id)}/sim/button`, { button, long });
	}
	getTime(id: string): Promise<TimeInfo> {
		return this.request('GET', this.dev(id, 'time'));
	}
	postTime(id: string, t: TimeSet): Promise<TimeInfo> {
		return this.request('POST', this.dev(id, 'time'), t);
	}
	postWifi(id: string, w: WifiSet): Promise<{ ok: boolean }> {
		return this.request('POST', this.dev(id, 'wifi'), w);
	}
	identify(id: string): Promise<{ ok: boolean }> {
		return this.request('POST', this.dev(id, 'identify'));
	}
}
