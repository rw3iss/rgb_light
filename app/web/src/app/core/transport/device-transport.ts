import type { DeviceConfig, DeviceInfo, DeviceState, RadioRequest, RadioStatus, Scene, Schedule, StatePatch, TimeInfo, TimeSet, WifiSet } from '../shared';

/**
 * One way of talking to a device. The UI never cares which: HTTP via the local server proxy,
 * the in-browser demo simulator, or Web Bluetooth. Live state arrives through DeviceStore
 * (server /ws stream, simulator ticks or BLE notifications).
 */
export interface DeviceTransport {
	readonly kind: 'http' | 'demo' | 'ble';
	getInfo(id: string): Promise<DeviceInfo>;
	getConfig(id: string): Promise<DeviceConfig>;
	putConfig(id: string, cfg: DeviceConfig): Promise<DeviceConfig>;
	getSchedule(id: string): Promise<Schedule>;
	putSchedule(id: string, s: Schedule): Promise<void>;
	getScenes(id: string): Promise<Scene[]>;
	putScenes(id: string, scenes: Scene[]): Promise<void>;
	/** Returns the new state when the transport replies with one. */
	patchState(id: string, p: StatePatch): Promise<DeviceState | null>;
	setTime(id: string, t: TimeSet): Promise<TimeInfo | null>;
	setWifi(id: string, w: WifiSet): Promise<void>;
	identify(id: string): Promise<void>;
	/** Radio request: wake Wi-Fi, open the hotspot or sleep now (docs/PROTOCOL.md "Radio"). Works on asleep tanks. */
	radio(id: string, req: RadioRequest): Promise<RadioResult>;
	/** Simulated front-panel button (simulators only; undefined = not supported). */
	pressButton?(id: string, button: PanelButton, long: boolean): Promise<DeviceState | null>;
}

export type PanelButton = 'power' | 'mode' | 'up' | 'down';

/** Reply of a radio request (server `POST /api/devices/:id/wake`: `{ok, via, radio?}`). */
export interface RadioResult {
	ok: boolean;
	/** How the request reached the tank. */
	via: 'ble' | 'wifi';
	/** Radio status after the request, when the transport has one. */
	radio?: RadioStatus;
}
