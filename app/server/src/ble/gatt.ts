/**
 * BLE GATT constants + compact state helpers (docs/PROTOCOL.md "BLE (GATT)").
 * Advertising carries only flags + the service UUID (name AquaLight-XXXXXX in the scan response): presence only.
 */
import type { DeviceState, Mode } from '@aqualight/shared';

export const BLE_SERVICE_UUID = '6e0a0001-7a3b-4c8e-9f1d-a9c0ffee0001';
export const BLE_CMD_UUID = '6e0a0002-7a3b-4c8e-9f1d-a9c0ffee0001';
export const BLE_STATE_UUID = '6e0a0003-7a3b-4c8e-9f1d-a9c0ffee0001';
export const BLE_NAME_PREFIX = 'AquaLight-';

const MODES: Mode[] = ['off', 'static', 'schedule', 'preview'];

/** BLE name of a device: AquaLight- + the last 3 bytes of its MAC, upper-case hex. */
export function bleNameForMac(mac: string | undefined | null): string | null {
	const hex = (mac ?? '').replace(/[^0-9a-fA-F]/g, '');
	return hex.length >= 6 ? BLE_NAME_PREFIX + hex.slice(-6).toUpperCase() : null;
}

/** True for a well-formed AquaLight BLE name. */
export function isAquaLightName(name: string | null | undefined): name is string {
	return !!name && /^AquaLight-[0-9A-F]{6}$/i.test(name);
}

/** Compact state on the BLE `state` characteristic: {"p":1,"m":"schedule","b":0.8,"e":1,"tod":43210,"c":[[r,g,b,w,ww],...]}. */
export interface CompactState {
	p: 0 | 1;
	m: Mode;
	b: number;
	e: 0 | 1;
	tod: number;
	c: number[][];
}

/** Validate a decoded compact state; returns null if malformed. */
export function parseCompactState(v: unknown): CompactState | null {
	const o = v as Partial<CompactState> | null;
	if (!o || typeof o !== 'object') return null;
	if (!MODES.includes(o.m as Mode) || typeof o.b !== 'number' || typeof o.tod !== 'number' || !Array.isArray(o.c)) return null;
	if (!o.c.every((a) => Array.isArray(a) && a.every((x) => typeof x === 'number' && Number.isFinite(x)))) return null;
	return { p: o.p ? 1 : 0, m: o.m as Mode, b: Math.min(1, Math.max(0, o.b)), e: o.e ? 1 : 0, tod: o.tod, c: o.c };
}

/** Merge a compact state into a cached full DeviceState (strips in config order, as the firmware writes them). */
export function mergeCompactState(prev: DeviceState, s: CompactState): DeviceState {
	const col = (a: number[] | undefined, fb: DeviceState['strips'][number]['current']) =>
		a ? { r: a[0] ?? 0, g: a[1] ?? 0, b: a[2] ?? 0, w: a[3] ?? 0, ww: a[4] ?? 0 } : fb;
	return {
		...prev,
		power: s.p === 1,
		mode: s.m,
		master: s.b,
		effectsEnabled: s.e === 1,
		time: { ...prev.time, tod: s.tod },
		strips: prev.strips.map((st, i) => ({ ...st, current: col(s.c[i], st.current), target: col(s.c[i], st.target) })),
	};
}
