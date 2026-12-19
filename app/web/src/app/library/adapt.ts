/**
 * Preset adaptation: abstract looks (presets.ts) -> concrete per-strip colors for a device.
 *
 * Per strip type:
 *  - white  : W = white + warm + luminance(rgb). Night blues mostly switch a white strip off.
 *  - rgb    : white / warm folded into R, G, B with the display tints (core/color.ts).
 *  - rgbw   : emitted color is computed, its common white part is moved to W, the rest stays RGB.
 *  - rgbww  : warm -> WW directly; cool white + rgb split into W + RGB like rgbw.
 * Strip roles: strips named "back"/"rear" (or the back half by order) trade white for
 * actinic blue (preset.backActinic); front strips get slightly more white.
 */
import { byPosition } from '../core/strip-order';
import { W_TINT, WW_TINT, cssColor, emittedRgb, linearToSrgb } from '../core/color';
import {
	type Color,
	type DeviceConfig,
	type EffectParams,
	type EffectWindow,
	type Keyframe,
	type Schedule,
	type Scene,
	type StaticStrip,
	type StripConfig,
	type StripType,
	EFFECT_NONE,
	MAX_EFFECT_WINDOWS,
	MAX_KEYS_PER_STRIP,
	clamp01,
	sampleTimeline,
} from '../core/shared';
import { findPreset, type Look, type LookKey, type Preset, type ProgramPreset, type StripRole } from './presets';

export interface AdaptResult {
	kind: Preset['kind'];
	/** Full schedule. For effect presets: no timelines, one all-day effect window (merge with applyEffectToSchedule). */
	schedule: Schedule;
	/** Static per-strip colors (scene look, program noon look; empty for effects). */
	static: StaticStrip[];
	/** Effect for static mode (EFFECT_NONE if the preset has none). */
	staticEffect: EffectParams;
	/** The effect of an effect preset (undefined for scenes / programs). */
	effect?: EffectParams;
}

const DEFAULT_BACK_ACTINIC = 0.3;
/** Actinic blue / violet the back strips get in exchange for white. */
const ACTINIC: [number, number, number] = [0.12, 0.08, 1];
const NOON = 12 * 3600;

const r4 = (v: number): number => Math.round(clamp01(v) * 1e4) / 1e4;
const luma = (r: number, g: number, b: number): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;

// ---------------------------------------------------------------- roles
/** Role of each enabled strip, by name first ("front" / "back" / "rear"), then by mounting position (back half = back). */
export function stripRoles(strips: StripConfig[]): Map<number, StripRole | null> {
	const out = new Map<number, StripRole | null>();
	const n = strips.length;
	byPosition(strips).forEach((s, idx) => {
		const name = s.name.toLowerCase();
		if (/\b(back|rear)\b/.test(name)) out.set(s.id, 'back');
		else if (/\bfront\b/.test(name)) out.set(s.id, 'front');
		else if (n < 2) out.set(s.id, null);
		else out.set(s.id, idx >= Math.ceil(n / 2) ? 'back' : 'front');
	});
	return out;
}

/** Apply the role bias to a look (k = preset.backActinic). */
export function roleLook(l: Look, role: StripRole | null, k: number): Look {
	if (!role || k <= 0) return l;
	if (role === 'front') return { ...l, white: Math.min(1, l.white * (1 + 0.25 * k)) };
	const moved = l.white * k;
	return {
		rgb: [l.rgb[0] + ACTINIC[0] * moved * 0.9, l.rgb[1] + ACTINIC[1] * moved * 0.9, l.rgb[2] + ACTINIC[2] * moved * 0.9],
		white: l.white - moved,
		warm: l.warm * (1 - 0.5 * k),
		i: l.i,
	};
}

// ---------------------------------------------------------------- look -> strip color
/** A look as a strip color + intensity. Color channels are normalized so the brightest is <= 1. */
export function lookToStrip(type: StripType, l: Look): { c: Color; i: number } {
	const [lr, lg, lb] = l.rgb;
	let c: Color;
	switch (type) {
		case 'white':
			c = { r: 0, g: 0, b: 0, w: l.white + l.warm + luma(lr, lg, lb), ww: 0 };
			break;
		case 'rgb':
			c = {
				r: lr + l.white * W_TINT[0] + l.warm * WW_TINT[0],
				g: lg + l.white * W_TINT[1] + l.warm * WW_TINT[1],
				b: lb + l.white * W_TINT[2] + l.warm * WW_TINT[2],
				w: 0,
				ww: 0,
			};
			break;
		case 'rgbw':
			c = splitWhite(lr + l.warm * WW_TINT[0], lg + l.warm * WW_TINT[1], lb + l.warm * WW_TINT[2], l.white);
			break;
		case 'rgbww':
			c = { ...splitWhite(lr, lg, lb, l.white), ww: l.warm };
			break;
	}
	const max = Math.max(c.r, c.g, c.b, c.w, c.ww ?? 0);
	if (max > 1) c = { r: c.r / max, g: c.g / max, b: c.b / max, w: c.w / max, ww: (c.ww ?? 0) / max };
	return {
		c: { r: r4(c.r), g: r4(c.g), b: r4(c.b), w: r4(c.w), ww: r4(c.ww ?? 0) },
		i: r4(l.i),
	};
}

/** Emitted (r,g,b) + cool white: move the common white part of the chroma into W. */
function splitWhite(r: number, g: number, b: number, white: number): Color {
	const er = r + white * W_TINT[0];
	const eg = g + white * W_TINT[1];
	const eb = b + white * W_TINT[2];
	const w = Math.max(0, Math.min(er / W_TINT[0], eg / W_TINT[1], eb / W_TINT[2]));
	return {
		r: Math.max(0, er - w * W_TINT[0]),
		g: Math.max(0, eg - w * W_TINT[1]),
		b: Math.max(0, eb - w * W_TINT[2]),
		w,
		ww: 0,
	};
}

// ---------------------------------------------------------------- adaptation
function enabledStrips(config: DeviceConfig): StripConfig[] {
	return config.strips.filter((s) => s.enabled);
}

function keysFor(strip: StripConfig, role: StripRole | null, k: number, keys: LookKey[]): Keyframe[] {
	return [...keys]
		.sort((a, b) => a.t - b.t)
		.slice(0, MAX_KEYS_PER_STRIP)
		.map((lk) => {
			const { c, i } = lookToStrip(strip.type, roleLook(lk.look, role, k));
			return { t: Math.round(lk.t) % 86400, c, i, ease: lk.ease ?? 'smooth' };
		});
}

function allDayWindow(effect: EffectParams): EffectWindow {
	return { from: 0, to: 0, fadeS: 0, strips: [], effect: { ...effect } };
}

function programWindows(p: ProgramPreset, roles: Map<number, StripRole | null>): EffectWindow[] {
	return p.effects.slice(0, MAX_EFFECT_WINDOWS).map((w) => {
		let strips: number[] = [];
		if (w.role) {
			strips = [...roles.entries()].filter(([, r]) => r === w.role).map(([id]) => id);
			if (strips.length === roles.size) strips = [];
		}
		return { from: w.from, to: w.to, fadeS: w.fadeS, strips, effect: { ...w.effect } };
	});
}

/** Static color for a strip from a sampled color (brightest channel -> 1, rest in i). */
function toStatic(strip: number, sampled: Color): StaticStrip {
	const max = Math.max(sampled.r, sampled.g, sampled.b, sampled.w, sampled.ww ?? 0);
	if (max <= 0) return { strip, c: { r: 0, g: 0, b: 0, w: 0, ww: 0 }, i: 0 };
	const n = (v: number) => r4(v / max);
	return { strip, c: { r: n(sampled.r), g: n(sampled.g), b: n(sampled.b), w: n(sampled.w), ww: n(sampled.ww ?? 0) }, i: r4(max) };
}

/** Adapt a built-in preset to a device's (enabled) strips. Pure. */
export function adaptPreset(preset: Preset, config: DeviceConfig): AdaptResult {
	const strips = enabledStrips(config);
	const roles = stripRoles(strips);
	const k = preset.backActinic ?? DEFAULT_BACK_ACTINIC;

	switch (preset.kind) {
		case 'effect':
			return {
				kind: 'effect',
				schedule: { version: 1, name: preset.name, transitionMs: 2000, timelines: [], effects: [allDayWindow(preset.effect)] },
				static: [],
				staticEffect: { ...preset.effect },
				effect: { ...preset.effect },
			};
		case 'scene': {
			const timelines = strips.map((s) => ({ strip: s.id, keys: keysFor(s, roles.get(s.id) ?? null, k, [{ t: 0, look: preset.look }]) }));
			return {
				kind: 'scene',
				schedule: {
					version: 1,
					name: preset.name,
					transitionMs: 2000,
					timelines,
					effects: preset.effect ? [allDayWindow(preset.effect)] : [],
				},
				static: timelines.map((tl) => ({ strip: tl.strip, c: { ...tl.keys[0].c }, i: tl.keys[0].i })),
				staticEffect: preset.effect ? { ...preset.effect } : { ...EFFECT_NONE },
			};
		}
		case 'program': {
			const timelines = strips.map((s) => ({ strip: s.id, keys: keysFor(s, roles.get(s.id) ?? null, k, preset.keys) }));
			const effects = programWindows(preset, roles);
			const midday = effects.find((w) => windowCovers(w, NOON))?.effect;
			return {
				kind: 'program',
				schedule: { version: 1, name: preset.name, transitionMs: preset.transitionMs ?? 2000, timelines, effects },
				static: timelines.map((tl) => toStatic(tl.strip, sampleTimeline(tl.keys, NOON))),
				staticEffect: midday ? { ...midday } : { ...EFFECT_NONE },
			};
		}
	}
}

function windowCovers(w: EffectWindow, tod: number): boolean {
	if (w.from === w.to) return true;
	const len = (w.to - w.from + 86400) % 86400;
	return (tod - w.from + 86400) % 86400 < len;
}

/**
 * Add an effect as a window to an existing schedule (for effect presets).
 * Replaces the oldest window when the schedule is full. Returns a new schedule.
 */
export function applyEffectToSchedule(schedule: Schedule, effect: EffectParams, from = 0, to = 0, fadeS = 0, strips: number[] = []): Schedule {
	const effects = [...schedule.effects, { from, to, fadeS, strips, effect: { ...effect } }];
	while (effects.length > MAX_EFFECT_WINDOWS) effects.shift();
	return { ...schedule, effects };
}

// ---------------------------------------------------------------- card previews
/** Look -> logical color (rgbww covers every component), already x intensity. */
function lookColor(l: Look): Color {
	return { r: l.rgb[0] * l.i, g: l.rgb[1] * l.i, b: l.rgb[2] * l.i, w: l.white * l.i, ww: l.warm * l.i };
}

function lookCss(l: Look): string {
	return cssColor('rgbww', lookColor(l));
}

/**
 * CSS linear-gradient for a preset card: programs = 24 h day (left = midnight),
 * scenes = front -> back role looks, effects = the preset swatch.
 */
export function previewGradient(preset: Preset, steps = 48): string {
	let stops: string[];
	switch (preset.kind) {
		case 'effect':
			stops = preset.swatch.length > 1 ? preset.swatch : [preset.swatch[0] ?? '#000', preset.swatch[0] ?? '#000'];
			break;
		case 'scene': {
			const k = preset.backActinic ?? DEFAULT_BACK_ACTINIC;
			stops = [lookCss(roleLook(preset.look, 'front', k)), lookCss(preset.look), lookCss(roleLook(preset.look, 'back', k))];
			break;
		}
		case 'program': {
			const keys: Keyframe[] = [...preset.keys]
				.sort((a, b) => a.t - b.t)
				.map((lk) => ({ t: lk.t, c: lookColor({ ...lk.look, i: 1 }), i: lk.look.i, ease: lk.ease ?? 'smooth' }));
			const n = Math.max(2, steps);
			stops = Array.from({ length: n }, (_, s) => {
				const c = sampleTimeline(keys, (s / (n - 1)) * 86399);
				return `${cssColor('rgbww', c)} ${((s / (n - 1)) * 100).toFixed(1)}%`;
			});
			break;
		}
	}
	return `linear-gradient(90deg, ${stops.join(', ')})`;
}

/** 24 h gradient of a concrete schedule: average emitted light of all strips (no effects). */
export function scheduleGradient(schedule: Schedule, config: DeviceConfig, steps = 48): string {
	const n = Math.max(2, steps);
	const stops = Array.from({ length: n }, (_, s) => {
		const tod = (s / (n - 1)) * 86399;
		const sum = [0, 0, 0];
		let count = 0;
		for (const tl of schedule.timelines) {
			const strip = config.strips.find((x) => x.id === tl.strip);
			if (!strip) continue;
			const e = emittedRgb(strip.type, sampleTimeline(tl.keys, tod));
			sum[0] += e[0];
			sum[1] += e[1];
			sum[2] += e[2];
			count++;
		}
		const avg = sum.map((v) => (count ? v / count : 0));
		const m = Math.max(1, ...avg);
		const [r, g, b] = avg.map((v) => Math.round(linearToSrgb(v / m) * 255));
		return `rgb(${r}, ${g}, ${b}) ${((s / (n - 1)) * 100).toFixed(1)}%`;
	});
	return `linear-gradient(90deg, ${stops.join(', ')})`;
}

/** Max scene name length stored on the device (front-panel display). */
export const SCENE_NAME_MAX = 24;

/**
 * Device front-panel Scene from a preset: scenes = their look + effect, programs = their noon
 * look + midday effect, effects = the Reef Daylight 14K look with that effect.
 */
export function presetToScene(preset: Preset, config: DeviceConfig): Scene {
	const src = preset.kind === 'effect' ? (findPreset('scene-reef-14k') ?? preset) : preset;
	const r = adaptPreset(src, config);
	const effect = preset.kind === 'effect' ? { ...preset.effect } : r.staticEffect;
	const name = preset.name.length > SCENE_NAME_MAX ? preset.name.slice(0, SCENE_NAME_MAX - 1).trimEnd() + '…' : preset.name;
	return { name, strips: r.static, effect };
}
