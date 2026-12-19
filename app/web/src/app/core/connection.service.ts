import { Injectable, inject, signal } from '@angular/core';
import { DemoSimulator } from './demo-simulator.service';
import { DeviceStore } from './device-store.service';
import { LiveService } from './live.service';
import { PersistenceService } from './persistence.service';
import { ServerApi } from './server-api.service';
import { SettingsService } from './settings.service';
import type { AppSettings } from './models';

const SETTINGS_KEY = 'web';

export type ConnectionMode = 'connecting' | 'online' | 'demo';

const PROBE_MS = 15000;
const PROBE_MAX_MS = 120000;

/**
 * Decides between "online" (local server reachable: devices + live stream + store sync)
 * and "demo" (server unreachable or offline mode: in-browser simulated tanks).
 * Keeps probing in the background and switches automatically.
 */
@Injectable({ providedIn: 'root' })
export class ConnectionService {
	private readonly api = inject(ServerApi);
	private readonly live = inject(LiveService);
	private readonly store = inject(DeviceStore);
	private readonly demo = inject(DemoSimulator);
	private readonly persistence = inject(PersistenceService);
	private readonly settings = inject(SettingsService);

	readonly mode = signal<ConnectionMode>('connecting');
	readonly demoReason = signal<'offline' | 'unreachable' | null>(null);
	private timer: ReturnType<typeof setTimeout> | null = null;
	private started = false;
	/** Background probe interval; doubles while the server stays unreachable (fewer failed requests in demo mode). */
	private probeMs = PROBE_MS;

	start(): void {
		if (this.started) return;
		this.started = true;
		// Mirror settings into the synced 'settings' collection (export / backup / other browsers).
		this.settings.onChange = (s) => void this.persistence.put<AppSettings>('settings', SETTINGS_KEY, s);
		void this.probe().then(() => this.schedule());
	}

	private schedule(): void {
		if (!this.started) return;
		this.timer = setTimeout(async () => {
			await this.background();
			this.probeMs = this.mode() === 'online' ? PROBE_MS : Math.min(PROBE_MAX_MS, this.probeMs * 2);
			this.schedule();
		}, this.probeMs);
	}

	/** Re-evaluate now (after settings changes). */
	async restart(): Promise<void> {
		this.live.disconnect();
		this.mode.set('connecting');
		this.probeMs = PROBE_MS;
		await this.probe();
	}

	private async background(): Promise<void> {
		const m = this.mode();
		if (m === 'demo' && !this.settings.settings().offline) await this.probe();
		else if (m === 'online' && !this.live.connected()) await this.probe();
	}

	private async probe(): Promise<void> {
		if (this.settings.settings().offline) {
			this.enterDemo('offline');
			return;
		}
		try {
			const list = await this.api.listDevices(2500);
			if (!Array.isArray(list)) throw new Error('Unexpected /api/devices response');
			this.enterOnline(list);
		} catch {
			this.enterDemo('unreachable');
		}
	}

	private enterOnline(list: Parameters<DeviceStore['setKnown']>[0]): void {
		const was = this.mode();
		if (this.demo.running) this.demo.stop();
		this.store.removeSource('demo');
		this.store.setKnown(list);
		this.live.connect();
		this.persistence.serverReachable = true;
		this.demoReason.set(null);
		this.mode.set('online');
		if (was !== 'online') {
			void this.persistence.syncAll().then(() => this.pullSettings());
			for (const url of this.settings.settings().manualUrls) this.api.addDevice(url).catch(() => undefined);
		}
	}

	private enterDemo(reason: 'offline' | 'unreachable'): void {
		this.live.disconnect();
		this.persistence.serverReachable = false;
		this.store.setKnown([]); // drop server devices
		this.demo.start();
		this.store.setKnown(this.demo.devices(), 'demo');
		this.demoReason.set(reason);
		this.mode.set('demo');
	}

	/** Shared settings from the server store: only theme and manual device URLs (server URL / offline stay per-browser). */
	private async pullSettings(): Promise<void> {
		const remote = await this.persistence.get<AppSettings>('settings', SETTINGS_KEY);
		if (!remote) return;
		const cur = this.settings.settings();
		const manualUrls = [...new Set([...cur.manualUrls, ...(remote.manualUrls ?? [])])];
		if (remote.theme !== cur.theme || manualUrls.length !== cur.manualUrls.length) {
			this.settings.update({ theme: remote.theme ?? cur.theme, manualUrls });
		}
	}

	stop(): void {
		if (this.timer) clearTimeout(this.timer);
		this.timer = null;
		this.started = false;
	}
}
