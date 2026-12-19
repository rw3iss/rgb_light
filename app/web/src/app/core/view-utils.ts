import type { DeviceView } from './models';
import { type Color, type StripConfig, type StripType, BLACK, DAY, clamp01, scaleColor } from './shared';
import type { TankStrip } from '../scene';
import { byPosition } from './strip-order';

/**
 * Strip descriptors for the 3D view: front -> back by position, live colors from state.
 * `StripState.current` is before master / power, so they are applied here: the view shows
 * what the tank emits, and the master slider and power switch change it at once.
 */
export function tankStrips(v: DeviceView | undefined, cfgOverride?: { strips: StripConfig[] } | null): TankStrip[] {
	if (!v) return [];
	const cfgStrips: StripConfig[] = byPosition(cfgOverride?.strips ?? v.config?.strips ?? []);
	const live = v.state?.strips ?? [];
	const k = v.state ? (v.state.power ? clamp01(v.state.master) : 0) : 1;
	const shown = (c: Color | undefined): Color => (c ? scaleColor(c, k) : BLACK);
	if (cfgStrips.length === 0)
		return live.map((s) => ({ type: 'rgbw' as StripType, color: shown(s.current), lengthIn: 48, enabled: true }));
	return cfgStrips.map((s) => ({
		type: s.type,
		color: shown(live.find((x) => x.id === s.id)?.current),
		lengthIn: s.lengthIn,
		enabled: s.enabled,
		label: s.name,
	}));
}

/** Stable small integer from a device id (3D layout seed). */
export function seedOf(id: string): number {
	let h = 7;
	for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
	return (h % 997) + 1;
}

/** "HH:MM" or "HH:MM:SS" for a time of day in seconds. */
export function fmtTod(t: number, seconds = false): string {
	t = ((Math.floor(t) % DAY) + DAY) % DAY;
	const hh = String(Math.floor(t / 3600)).padStart(2, '0');
	const mm = String(Math.floor((t % 3600) / 60)).padStart(2, '0');
	const ss = String(t % 60).padStart(2, '0');
	return seconds ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;
}

/** Device time of day now, extrapolated from the last state. */
export function deviceTodNow(v: DeviceView | undefined, nowMs = Date.now()): number | null {
	if (!v?.state) return null;
	const sim = v.state.preview?.simTod;
	if (v.state.mode === 'preview' && sim !== undefined) return sim;
	return (v.state.time.tod + (nowMs - v.stateAt) / 1000) % DAY;
}

export const MODE_LABEL: Record<string, string> = { schedule: 'Schedule', static: 'Static', off: 'Off', preview: 'Preview' };
