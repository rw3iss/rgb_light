import { roundColor } from './color';
import type { Color, DeviceState, StatePatch, StaticStrip, StripConfig, StripType } from './shared';

/** Color a dark strip starts from when the user raises its intensity (per strip type). */
export function defaultStaticColor(type: StripType): Color {
	return type === 'rgb' ? { r: 1, g: 1, b: 1, w: 0, ww: 0 } : { r: 0, g: 0, b: 0, w: 1, ww: 0 };
}

/**
 * The static color + intensity a strip shows in the controls:
 * - its stored static entry, if any;
 * - in static mode without an entry: off (the engine renders it black);
 * - otherwise what the strip targets right now (schedule), split into normalized color x intensity.
 */
export function currentStatic(state: DeviceState | null, strip: StripConfig): StaticStrip {
	const hit = state?.static.find((x) => x.strip === strip.id);
	if (hit) return { strip: strip.id, c: { ...hit.c }, i: hit.i };
	const cur = state && state.mode !== 'static' && state.mode !== 'off' ? state.strips.find((x) => x.id === strip.id)?.target : undefined;
	const m = cur ? Math.max(cur.r, cur.g, cur.b, cur.w, cur.ww ?? 0) : 0;
	if (!cur || m <= 0) return { strip: strip.id, c: defaultStaticColor(strip.type), i: 0 };
	return {
		strip: strip.id,
		c: roundColor({ r: cur.r / m, g: cur.g / m, b: cur.b / m, w: cur.w / m, ww: (cur.ww ?? 0) / m }),
		i: Math.round(m * 1e4) / 1e4,
	};
}

/** True when every given strip has a stored static entry and the tank is already in static mode. */
function staticComplete(state: DeviceState | null, strips: StripConfig[]): boolean {
	return !!state && state.mode === 'static' && strips.every((s) => state.static.some((x) => x.strip === s.id));
}

/**
 * Patch for a static color change on one strip. The engine switches to static mode when `static`
 * is given and renders strips without an entry black, so when the tank is not fully static yet,
 * every strip is sent (the others keep what they show now).
 */
export function staticChangePatch(state: DeviceState | null, strips: StripConfig[], change: StaticStrip): StatePatch {
	const one = { strip: change.strip, c: roundColor(change.c), i: Math.round(change.i * 1e4) / 1e4 };
	if (staticComplete(state, strips)) return { static: [one] };
	return { static: strips.map((s) => (s.id === change.strip ? one : currentStatic(state, s))) };
}

/** Patch for the Static mode button: seeds missing static entries from what the strips show now. */
export function staticModePatch(state: DeviceState | null, strips: StripConfig[]): StatePatch {
	if (state && strips.every((s) => state.static.some((x) => x.strip === s.id))) return { mode: 'static' };
	return { mode: 'static', static: strips.map((s) => currentStatic(state, s)) };
}

/**
 * Leading + trailing throttle per key: the first call runs at once, further calls during the
 * window collapse into one trailing call with the latest arguments (~10 Hz while dragging).
 */
export class Throttler {
	private slots = new Map<string, { timer: ReturnType<typeof setTimeout>; pending: (() => void) | null }>();
	constructor(private readonly ms = 100) {}

	run(key: string, fn: () => void): void {
		const slot = this.slots.get(key);
		if (slot) {
			slot.pending = fn;
			return;
		}
		fn();
		const s = { pending: null as (() => void) | null, timer: setTimeout(() => this.flush(key), this.ms) };
		this.slots.set(key, s);
	}

	private flush(key: string): void {
		const s = this.slots.get(key);
		this.slots.delete(key);
		if (s?.pending) this.run(key, s.pending);
	}
}
