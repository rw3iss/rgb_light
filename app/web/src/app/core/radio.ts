import type { DeviceView } from './models';
import { type DeviceConfig, type LocalClientMsg, RADIO_DEFAULTS, type RadioConfig, type RadioStatus } from './shared';

/**
 * Pure radio helpers (docs/PROTOCOL.md "Radio"): config defaults + validation, status chips,
 * available actions and the WS /ws `view` message.
 */

/** The tank's radio policy; a missing `config.radio` (older firmware / BLE default config) means RADIO_DEFAULTS. */
export function radioConfig(cfg: DeviceConfig | null | undefined): RadioConfig {
	return { ...RADIO_DEFAULTS, ...(cfg?.radio ?? {}) };
}

export type RadioErrors = Partial<Record<keyof RadioConfig, string>>;

const PRINTABLE_ASCII = /^[\x20-\x7e]*$/;

/** Field errors for a radio config (empty object = valid). Ranges from protocol.ts RadioConfig. */
export function validateRadio(r: RadioConfig): RadioErrors {
	const e: RadioErrors = {};
	if (!Number.isInteger(r.awakeMin) || r.awakeMin < 1 || r.awakeMin > 120) e.awakeMin = 'Use 1 to 120 minutes.';
	if (!Number.isInteger(r.syncH) || r.syncH < 0 || r.syncH > 168) e.syncH = 'Use 0 to 168 hours (0 = never).';
	if (!Number.isInteger(r.bleIntervalS) || r.bleIntervalS < 1 || r.bleIntervalS > 10) e.bleIntervalS = 'Use 1 to 10 seconds.';
	const shared = r.network === 'shared';
	const ssid = r.sharedSsid.trim();
	if (shared && ssid.length === 0) e.sharedSsid = 'Enter a network name.';
	else if (new TextEncoder().encode(ssid).length > 32) e.sharedSsid = 'Use at most 32 bytes (fewer with accents or emoji).';
	const pass = r.sharedPass;
	if (shared || pass.length > 0) {
		if (pass.length < 8 || pass.length > 63) e.sharedPass = shared && pass.length === 0 ? 'A password is required for the shared network (8 to 63 characters).' : 'Use 8 to 63 characters.';
		else if (!PRINTABLE_ASCII.test(pass)) e.sharedPass = 'Use letters, digits and symbols only (no accents or emoji).';
	}
	return e;
}

export function radioValid(r: RadioConfig): boolean {
	return Object.keys(validateRadio(r)).length === 0;
}

/** Copy the network settings (network, SSID, password) of `src` into another tank's config. */
export function withNetworkSettings(cfg: DeviceConfig, src: RadioConfig): DeviceConfig {
	const r = radioConfig(cfg);
	return { ...cfg, radio: { ...r, network: src.network, sharedSsid: src.sharedSsid, sharedPass: src.sharedPass } };
}

// ---------------------------------------------------------------- status

export type ChipTone = 'asleep' | 'ble' | 'wifi' | 'hotspot' | 'off' | 'muted';
export interface RadioChip {
	text: string;
	tone: ChipTone;
	title: string;
}

/** Seconds left until Wi-Fi sleeps (-1 = no sleep pending), extrapolated from when the status arrived. */
export function sleepLeftS(r: RadioStatus | undefined, radioAt: number, nowMs: number): number {
	if (!r || r.sleepInS < 0) return -1;
	return Math.max(0, Math.round(r.sleepInS - (nowMs - radioAt) / 1000));
}

/** "m:ss" for a countdown. */
export function fmtCountdown(s: number): string {
	const m = Math.floor(s / 60);
	return `${m}:${String(s % 60).padStart(2, '0')}`;
}

/** The radio mode we believe the tank uses (status first, then config, then the default). */
function modeOf(v: DeviceView): RadioConfig['mode'] {
	return v.info?.radio?.mode ?? v.config?.radio?.mode ?? RADIO_DEFAULTS.mode;
}

/**
 * Status chips for a tank card / the tank page. Empty when the tank reports no radio status
 * (older firmware) and is not asleep.
 */
export function radioChips(v: DeviceView, nowMs: number): RadioChip[] {
	const out: RadioChip[] = [];
	const r = v.info?.radio;
	if (v.asleep) {
		const mode = modeOf(v);
		out.push(
			mode === 'off'
				? { text: 'Asleep · radio off', tone: 'asleep', title: 'Wi-Fi and Bluetooth are off. Wake it with the panel (POWER + MODE 3 s). The lights keep running.' }
				: { text: 'Asleep · Bluetooth', tone: 'asleep', title: 'Wi-Fi sleeps to stay quiet. Wake it to change settings. The lights keep running.' },
		);
	} else if (r) {
		const left = sleepLeftS(r, v.radioAt, nowMs);
		const sleeps = left >= 0 ? ` · sleeps in ${fmtCountdown(left)}` : '';
		switch (r.wifi) {
			case 'station':
				out.push({ text: (r.network === 'shared' ? 'Shared net' : 'Wi-Fi') + sleeps, tone: 'wifi', title: r.mode === 'wifi' ? 'Wi-Fi always on' : `Awake (${r.wake})` });
				break;
			case 'connecting':
				out.push({ text: 'Wi-Fi connecting…', tone: 'wifi', title: 'Joining the network' });
				break;
			case 'hotspot':
				out.push({ text: `Hotspot${r.apClients ? ` · ${r.apClients} joined` : ''}${sleeps}`, tone: 'hotspot', title: `Join the AquaLight-… Wi-Fi network to control this tank` });
				break;
			case 'host':
				out.push({ text: `Shared-net host${r.apClients ? ` · ${r.apClients} joined` : ''}${sleeps}`, tone: 'hotspot', title: 'This tank runs the shared AquaLight network' });
				break;
			case 'off':
				out.push(r.ble ? { text: 'Bluetooth', tone: 'ble', title: 'Wi-Fi is off; Bluetooth is on' } : { text: 'Radio off', tone: 'off', title: 'Wi-Fi and Bluetooth are off' });
				break;
		}
		if (r.wifi !== 'off' && r.bleClients > 0) out.push({ text: 'BLE connected', tone: 'ble', title: `${r.bleClients} Bluetooth client(s)` });
	}
	if (v.bleSeen) out.push({ text: 'BLE seen', tone: 'muted', title: 'The server saw this tank over Bluetooth in the last 2 minutes' });
	return out;
}

export interface RadioActions {
	wake: boolean;
	hotspot: boolean;
	sleep: boolean;
}

/** Which radio buttons make sense now. Nothing for tanks without radio status that are not asleep. */
export function radioActions(v: DeviceView): RadioActions {
	if (v.asleep) return { wake: true, hotspot: true, sleep: false };
	const r = v.info?.radio;
	if (!r) return { wake: false, hotspot: false, sleep: false };
	const awake = r.wifi !== 'off';
	return {
		wake: !awake || r.sleepInS >= 0,
		hotspot: r.wifi !== 'hotspot' && r.wifi !== 'host',
		// mode 'wifi' only goes back to sleep from the hotspot; the other modes from any awake window
		sleep: r.mode === 'wifi' ? r.wifi === 'hotspot' : awake,
	};
}

// ---------------------------------------------------------------- view message

/** Tank id of a router URL (`/tank/:id`), or null. */
export function tankIdFromUrl(url: string): string | null {
	const m = /^\/tank\/([^/?#]+)/.exec(url);
	return m ? decodeURIComponent(m[1]) : null;
}

/** LocalClientMsg for WS /ws: which tank pages are open while the UI is visible. */
export function viewMessage(visible: boolean, url: string): LocalClientMsg {
	const id = tankIdFromUrl(url);
	return { type: 'view', visible, open: visible && id ? [id] : [] };
}
