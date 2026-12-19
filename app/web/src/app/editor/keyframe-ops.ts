/**
 * Pure, immutable edit operations on a Schedule (keyframes + effect windows).
 * Every function returns a new Schedule; inputs are never mutated.
 */
import { roundColor } from '../core/color';
import {
	DAY,
	EFFECT_NONE,
	MAX_EFFECT_WINDOWS,
	MAX_KEYS_PER_STRIP,
	sampleTimeline,
	type Color,
	type DeviceConfig,
	type EffectParams,
	type EffectWindow,
	type Keyframe,
	type Schedule,
	type StripTimeline,
} from '../core/shared';

export const MINUTE = 60;
const LAST_T = DAY - 1;

const clampT = (t: number): number => Math.min(LAST_T, Math.max(0, Math.round(t)));
const wrapT = (t: number): number => ((Math.round(t) % DAY) + DAY) % DAY;
const snapMinute = (t: number): number => Math.min(LAST_T, Math.max(0, Math.round(t / MINUTE) * MINUTE));
const round4 = (v: number): number => Math.round(v * 1e4) / 1e4;
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** "HH:MM" for a time of day in seconds. */
export function formatTod(t: number): string {
	const s = wrapT(t);
	const hh = Math.floor(s / 3600);
	const mm = Math.floor((s % 3600) / 60);
	return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Parse "HH:MM" or "HH:MM:SS" -> seconds; null if invalid. "24:00" -> 86399. */
export function parseTod(s: string): number | null {
	const m = /^\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*$/.exec(s);
	if (!m) return null;
	const hh = +m[1];
	const mm = +m[2];
	const ss = m[3] ? +m[3] : 0;
	if (mm > 59 || ss > 59 || hh > 24 || (hh === 24 && (mm > 0 || ss > 0))) return null;
	return hh === 24 ? LAST_T : hh * 3600 + mm * 60 + ss;
}

function timeline(s: Schedule, strip: number): StripTimeline | undefined {
	return s.timelines.find((t) => t.strip === strip);
}

function withKeys(s: Schedule, strip: number, keys: Keyframe[]): Schedule {
	const exists = s.timelines.some((t) => t.strip === strip);
	const timelines = exists
		? s.timelines.map((t) => (t.strip === strip ? { ...t, keys } : t))
		: [...s.timelines, { strip, keys }].sort((a, b) => a.strip - b.strip);
	return { ...s, timelines };
}

const sortKeys = (keys: Keyframe[]): Keyframe[] => [...keys].sort((a, b) => a.t - b.t);

/** Move t away from times already used by other keys (nudges by 60 s, forward then backward). */
function freeT(keys: Keyframe[], t: number, skip = -1): number {
	const used = new Set(keys.filter((_, i) => i !== skip).map((k) => k.t));
	if (!used.has(t)) return t;
	for (let n = 1; n < DAY / MINUTE; n++) {
		const fwd = t + n * MINUTE;
		if (fwd <= LAST_T && !used.has(fwd)) return fwd;
		const back = t - n * MINUTE;
		if (back >= 0 && !used.has(back)) return back;
	}
	return t;
}

export interface KeyEditResult {
	schedule: Schedule;
	/** Index of the affected key in the (sorted) strip keys; -1 if nothing changed. */
	index: number;
}

/**
 * Add a keyframe. Without a color, samples the current timeline at t (so the curve does not change).
 * t snaps to the minute. Returns index -1 (and the same schedule) if the strip is full.
 */
export function addKey(s: Schedule, strip: number, t: number, c?: Color, i?: number): KeyEditResult {
	const keys = timeline(s, strip)?.keys ?? [];
	if (keys.length >= MAX_KEYS_PER_STRIP) return { schedule: s, index: -1 };
	const tt = freeT(keys, snapMinute(t));
	let color: Color;
	let inten: number;
	if (c) {
		color = c;
		inten = i ?? 1;
	} else if (keys.length) {
		// sample color x intensity; store as unit-ish color with the max channel as intensity
		const sampled = sampleTimeline(keys, tt);
		const peak = Math.max(sampled.r, sampled.g, sampled.b, sampled.w, sampled.ww ?? 0);
		if (i !== undefined) {
			inten = i;
			color = peak > 0 && i > 0 ? scale(sampled, 1 / i) : sampled;
		} else if (peak > 0) {
			inten = peak;
			color = scale(sampled, 1 / peak);
		} else {
			inten = 0;
			color = sampled;
		}
	} else {
		color = { r: 0, g: 0, b: 0, w: 1, ww: 0 };
		inten = i ?? 1;
	}
	const key: Keyframe = { t: tt, c: roundColor(clampColor(color)), i: round4(clamp01(inten)), ease: 'smooth' };
	const next = sortKeys([...keys, key]);
	return { schedule: withKeys(s, strip, next), index: next.indexOf(key) };
}

function scale(c: Color, k: number): Color {
	return { r: c.r * k, g: c.g * k, b: c.b * k, w: c.w * k, ww: (c.ww ?? 0) * k };
}

function clampColor(c: Color): Color {
	return { r: clamp01(c.r), g: clamp01(c.g), b: clamp01(c.b), w: clamp01(c.w), ww: clamp01(c.ww ?? 0) };
}

/** Remove a key. The last remaining key of a strip is never removed. */
export function removeKey(s: Schedule, strip: number, index: number): Schedule {
	const keys = timeline(s, strip)?.keys;
	if (!keys || keys.length <= 1 || index < 0 || index >= keys.length) return s;
	return withKeys(
		s,
		strip,
		keys.filter((_, k) => k !== index),
	);
}

/** Move a key to a new time (clamped 0..86399, re-sorted; collisions are nudged by 60 s). */
export function moveKey(s: Schedule, strip: number, index: number, newT: number): KeyEditResult {
	const keys = timeline(s, strip)?.keys;
	if (!keys || index < 0 || index >= keys.length) return { schedule: s, index: -1 };
	const t = freeT(keys, clampT(newT), index);
	const moved: Keyframe = { ...keys[index], t };
	const next = sortKeys(keys.map((k, n) => (n === index ? moved : k)));
	return { schedule: withKeys(s, strip, next), index: next.indexOf(moved) };
}

export interface KeyPatch {
	c?: Color;
	i?: number;
	ease?: Keyframe['ease'];
	t?: number;
}

/** Patch a key's color / intensity / ease / time. Returns the key's new index (time edits re-sort). */
export function updateKey(s: Schedule, strip: number, index: number, patch: KeyPatch): KeyEditResult {
	const keys = timeline(s, strip)?.keys;
	if (!keys || index < 0 || index >= keys.length) return { schedule: s, index: -1 };
	const k = keys[index];
	const upd: Keyframe = {
		...k,
		...(patch.c ? { c: roundColor(clampColor(patch.c)) } : {}),
		...(patch.i !== undefined ? { i: round4(clamp01(patch.i)) } : {}),
		...(patch.ease ? { ease: patch.ease } : {}),
	};
	const next = keys.map((x, n) => (n === index ? upd : x));
	const s2 = withKeys(s, strip, next);
	if (patch.t !== undefined && patch.t !== k.t) return moveKey(s2, strip, index, patch.t);
	return { schedule: s2, index };
}

/**
 * Set (or add) a key at time t with color c / intensity i on every listed strip.
 * Used by "copy color to all strips at this time".
 */
export function setColorAt(s: Schedule, strips: number[], t: number, c: Color, i: number): Schedule {
	let out = s;
	for (const strip of strips) {
		const keys = timeline(out, strip)?.keys ?? [];
		const idx = keys.findIndex((k) => k.t === t);
		out = idx >= 0 ? updateKey(out, strip, idx, { c, i }).schedule : addKey(out, strip, t, c, i).schedule;
	}
	return out;
}

/** Deep copy of a key for clipboard use. */
export function copyKey(s: Schedule, strip: number, index: number): Keyframe | null {
	const k = timeline(s, strip)?.keys[index];
	return k ? { ...k, c: { ...k.c } } : null;
}

/** Paste a copied key's color / intensity / ease at time t on a strip. */
export function pasteKey(s: Schedule, strip: number, t: number, k: Keyframe): KeyEditResult {
	const r = addKey(s, strip, t, k.c, k.i);
	if (r.index < 0) return r;
	return updateKey(r.schedule, strip, r.index, { ease: k.ease ?? 'smooth' });
}

// ---------------------------------------------------------------- effect windows
export const DEFAULT_WINDOW_EFFECT: EffectParams = {
	...EFFECT_NONE,
	type: 'shimmer',
	level: 0.5,
	hueVar: 0.2,
	outerPeriodS: 60,
	innerPeriodS: 4,
};

export function addWindow(s: Schedule, from: number, to: number, effect?: EffectParams): KeyEditResult {
	if (s.effects.length >= MAX_EFFECT_WINDOWS) return { schedule: s, index: -1 };
	const w: EffectWindow = {
		from: wrapT(from),
		to: wrapT(to),
		fadeS: 600,
		strips: [],
		effect: { ...(effect ?? DEFAULT_WINDOW_EFFECT) },
	};
	const effects = [...s.effects, w];
	return { schedule: { ...s, effects }, index: effects.length - 1 };
}

export interface WindowPatch {
	from?: number;
	to?: number;
	fadeS?: number;
	strips?: number[];
	effect?: Partial<EffectParams>;
}

export function updateWindow(s: Schedule, index: number, patch: WindowPatch): Schedule {
	const w = s.effects[index];
	if (!w) return s;
	const upd: EffectWindow = {
		...w,
		...(patch.from !== undefined ? { from: wrapT(patch.from) } : {}),
		...(patch.to !== undefined ? { to: wrapT(patch.to) } : {}),
		...(patch.fadeS !== undefined ? { fadeS: Math.max(0, Math.round(patch.fadeS)) } : {}),
		...(patch.strips ? { strips: [...patch.strips].sort((a, b) => a - b) } : {}),
		effect: patch.effect ? { ...w.effect, ...patch.effect } : w.effect,
	};
	return { ...s, effects: s.effects.map((x, n) => (n === index ? upd : x)) };
}

/** Shift a window by deltaS seconds; both edges wrap across midnight. All-day windows stay put. */
export function moveWindow(s: Schedule, index: number, deltaS: number): Schedule {
	const w = s.effects[index];
	if (!w || w.from === w.to) return s;
	return updateWindow(s, index, { from: w.from + deltaS, to: w.to + deltaS });
}

/** Move one edge of a window to time t. An edge never lands on the other edge (that would mean "all day"). */
export function resizeWindow(s: Schedule, index: number, edge: 'from' | 'to', t: number): Schedule {
	const w = s.effects[index];
	if (!w) return s;
	let tt = wrapT(t);
	const other = edge === 'from' ? w.to : w.from;
	if (tt === other) tt = wrapT(edge === 'from' ? tt - MINUTE : tt + MINUTE);
	return updateWindow(s, index, { [edge]: tt });
}

export function removeWindow(s: Schedule, index: number): Schedule {
	if (index < 0 || index >= s.effects.length) return s;
	return { ...s, effects: s.effects.filter((_, n) => n !== index) };
}

/** Segments [start, end) in seconds a window covers on a 0..DAY axis (two when it wraps midnight). */
export function windowSegments(w: EffectWindow): [number, number][] {
	if (w.from === w.to) return [[0, DAY]];
	if (w.from < w.to) return [[w.from, w.to]];
	return [
		[w.from, DAY],
		[0, w.to],
	];
}

// ---------------------------------------------------------------- timelines vs config
/** Default timeline for a new strip: dark at night, full white-ish at noon. */
export function defaultTimeline(strip: number): StripTimeline {
	const dark: Color = { r: 0, g: 0.02, b: 0.12, w: 0, ww: 0 };
	const day: Color = { r: 0.6, g: 0.7, b: 1, w: 1, ww: 0 };
	return {
		strip,
		keys: [
			{ t: 0, c: dark, i: 0.2, ease: 'smooth' },
			{ t: 8 * 3600, c: day, i: 0.9, ease: 'smooth' },
			{ t: 18 * 3600, c: day, i: 0.9, ease: 'smooth' },
			{ t: 21 * 3600, c: dark, i: 0.2, ease: 'smooth' },
		],
	};
}

/**
 * Make the schedule's timelines match the config: add a default timeline for every enabled
 * strip without one and drop timelines (and window strip refs) for strips that no longer exist.
 */
export function ensureTimelines(s: Schedule, cfg: DeviceConfig): Schedule {
	const ids = new Set(cfg.strips.map((x) => x.id));
	const kept = s.timelines.filter((t) => ids.has(t.strip));
	const have = new Set(kept.map((t) => t.strip));
	const added = cfg.strips.filter((x) => x.enabled && !have.has(x.id)).map((x) => defaultTimeline(x.id));
	const effects = s.effects.map((w) =>
		w.strips.some((id) => !ids.has(id)) ? { ...w, strips: w.strips.filter((id) => ids.has(id)) } : w,
	);
	const changed = added.length > 0 || kept.length !== s.timelines.length || effects.some((w, i) => w !== s.effects[i]);
	if (!changed) return s;
	return { ...s, timelines: [...kept, ...added].sort((a, b) => a.strip - b.strip), effects };
}
