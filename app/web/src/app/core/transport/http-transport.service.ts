import { Injectable, inject } from '@angular/core';
import { ServerApi } from '../server-api.service';
import type { DeviceConfig, DeviceInfo, DeviceState, RadioRequest, Scene, Schedule, StatePatch, TimeInfo, TimeSet, WifiSet } from '../shared';
import type { DeviceTransport, PanelButton, RadioResult } from './device-transport';

/** Device access through the local server's proxy (/api/devices/:id/api/*). */
@Injectable({ providedIn: 'root' })
export class HttpTransport implements DeviceTransport {
	readonly kind = 'http' as const;
	private readonly api = inject(ServerApi);

	getInfo(id: string): Promise<DeviceInfo> {
		return this.api.getInfo(id);
	}
	getConfig(id: string): Promise<DeviceConfig> {
		return this.api.getConfig(id);
	}
	putConfig(id: string, cfg: DeviceConfig): Promise<DeviceConfig> {
		return this.api.putConfig(id, cfg);
	}
	getSchedule(id: string): Promise<Schedule> {
		return this.api.getSchedule(id);
	}
	async putSchedule(id: string, s: Schedule): Promise<void> {
		await this.api.putSchedule(id, s);
	}
	getScenes(id: string): Promise<Scene[]> {
		return this.api.getScenes(id);
	}
	async putScenes(id: string, scenes: Scene[]): Promise<void> {
		await this.api.putScenes(id, scenes);
	}
	patchState(id: string, p: StatePatch): Promise<DeviceState | null> {
		return this.api.postState(id, p);
	}
	setTime(id: string, t: TimeSet): Promise<TimeInfo | null> {
		return this.api.postTime(id, t);
	}
	async setWifi(id: string, w: WifiSet): Promise<void> {
		await this.api.postWifi(id, w);
	}
	pressButton(id: string, button: PanelButton, long: boolean): Promise<DeviceState | null> {
		return this.api.simButton(id, button, long);
	}
	async identify(id: string): Promise<void> {
		await this.api.identify(id);
	}
	radio(id: string, req: RadioRequest): Promise<RadioResult> {
		return this.api.wake(id, req);
	}
}
