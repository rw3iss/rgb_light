/**
 * Color sets: saved static looks for all strips at once (library "Color sets" tab,
 * Live controls "Color set" menu). Pure functions; the store is LibraryStore.
 *
 * A set can go to any tank. Strips are matched by type and front-to-back order:
 * the k-th strip of a type on the target gets the k-th strip of the same type in the set.
 * A target strip with no same-type match gets the set strip at the same position
 * (or the last one), converted to the target strip type.
 */
import { cssColor, roundColor } from '../core/color';
import type { ColorSet, ColorSetStrip } from '../core/models';
import { type Color, type DeviceConfig, type DeviceState, type Schedule, type StatePatch, type StaticStrip, type StripConfig, type StripType } from '../core/shared';
import { currentStatic } from '../core/static-patch';
import { byPosition } from '../core/strip-order';
import { applyEffectToSchedule } from './adapt';

/** Max color set name length. */
export const COLOR_SET_NAME_MAX = 40;

export function newColorSetId(): string {
	return `cs-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Name compare used for "already exists" checks (trimmed, case-insensitive). */
export function sameName(a: string, b: string): boolean {
	return a.trim().toLowerCase() === b.trim().toLowerCase();
}

/**
 * Capture what the enabled strips show now (static entry, or the schedule target) as a color set.
 * The static effect is kept only when the tank is in static mode.
 */
export function captureColorSet(name: string, state: DeviceState | null, config: DeviceConfig, id = newColorSetId(), createdAt = Date.now()): ColorSet {
	const strips: ColorSetStrip[] = byPosition(config.strips.filter((s) => s.enabled)).map((s, k) => {
		const cur = currentStatic(state, s);
		return { strip: s.id, position: k, type: s.type, name: s.name, c: roundColor(cur.c), i: cur.i };
	});
	const effect = state?.mode === 'static' ? { ...state.staticEffect } : null;
	return { id, name: name.trim().slice(0, COLOR_SET_NAME_MAX), strips, effect, createdAt, updatedAt: Date.now() };
}

const min1 = (v: number): number => Math.min(1, Math.max(0, v));

/** Convert a strip color to another strip type (white mixes into RGB, RGB-only becomes white level, ...). */
export function convertColor(c: Color, to: StripType): Color {
	const ww = c.ww ?? 0;
	switch (to) {
		case 'white': {
			const w = c.w > 0 || ww > 0 ? Math.max(c.w, ww) : Math.max(c.r, c.g, c.b);
			return { r: 0, g: 0, b: 0, w: min1(w), ww: 0 };
		}
		case 'rgb': {
			const add = c.w + ww;
			return { r: min1(c.r + add), g: min1(c.g + add), b: min1(c.b + add), w: 0, ww: 0 };
		}
		case 'rgbw':
			return { r: c.r, g: c.g, b: c.b, w: min1(c.w + ww), ww: 0 };
		case 'rgbww':
			return { r: c.r, g: c.g, b: c.b, w: c.w, ww };
	}
}

/** The set strip each target strip uses (targets = enabled strips, any order). */
export function matchStrips(set: ColorSet, targets: StripConfig[]): Map<number, ColorSetStrip> {
	const src = [...set.strips].sort((a, b) => a.position - b.position);
	const out = new Map<number, ColorSetStrip>();
	if (!src.length) return out;
	const seen = new Map<StripType, number>();
	byPosition(targets).forEach((t, k) => {
		const n = seen.get(t.type) ?? 0;
		seen.set(t.type, n + 1);
		const same = src.filter((x) => x.type === t.type);
		out.set(t.id, same[n] ?? src[Math.min(k, src.length - 1)]);
	});
	return out;
}

/** Static entries for the target strips from a set. */
export function colorSetStatic(set: ColorSet, targets: StripConfig[]): StaticStrip[] {
	const m = matchStrips(set, targets);
	return byPosition(targets)
		.filter((t) => m.has(t.id))
		.map((t) => {
			const s = m.get(t.id)!;
			return { strip: t.id, c: roundColor(convertColor(s.c, t.type)), i: Math.round(s.i * 1e4) / 1e4 };
		});
}

/** State patch that shows a set on a tank (static mode, every enabled strip, plus the saved effect). */
export function colorSetPatch(set: ColorSet, config: DeviceConfig): StatePatch {
	const p: StatePatch = { mode: 'static', static: colorSetStatic(set, config.strips.filter((s) => s.enabled)) };
	if (set.effect) p.staticEffect = { ...set.effect };
	return p;
}

/** A new all-day schedule that starts from a set: one key per strip at 00:00 (edit from there). */
export function colorSetSchedule(set: ColorSet, config: DeviceConfig): Schedule {
	const entries = colorSetStatic(set, config.strips.filter((s) => s.enabled));
	const sched: Schedule = {
		version: 1,
		name: set.name,
		transitionMs: 2000,
		timelines: entries.map((e) => ({ strip: e.strip, keys: [{ t: 0, c: e.c, i: e.i, ease: 'smooth' }] })),
		effects: [],
	};
	return set.effect && set.effect.type !== 'none' ? applyEffectToSchedule(sched, set.effect) : sched;
}

/** CSS colors (front -> back) for a set's swatch. */
export function colorSetSwatches(set: ColorSet): string[] {
	return [...set.strips]
		.sort((a, b) => a.position - b.position)
		.map((s) => cssColor(s.type, { r: s.c.r * s.i, g: s.c.g * s.i, b: s.c.b * s.i, w: s.c.w * s.i, ww: (s.c.ww ?? 0) * s.i }));
}
