import { describe, expect, it } from 'vitest';
import {
	DAY,
	Engine,
	POWER_FADE_MS,
	STATIC_FADE_MS,
	MOD_IDENTITY,
	applyMod,
	color,
	colorCompFactor,
	combineMods,
	computeOutputs,
	driveGain,
	defaultConfig,
	defaultEngineState,
	effectMod,
	estimateChannelCurrentA,
	makeStrip,
	previewAt,
	sampleTimeline,
	scheduleMod,
	toChannels,
	windowWeight,
	type EffectMod,
} from '../src/engine';
import {
	EFFECT_NONE,
	type Color,
	type DeviceConfig,
	type EffectParams,
	type EffectType,
	type EffectWindow,
	type Keyframe,
	type Schedule,
} from '../src/protocol';

const H = 3600;

const fx = (over: Partial<EffectParams> = {}): EffectParams => ({
	...EFFECT_NONE,
	type: 'shimmer',
	level: 1,
	hueVar: 1,
	speed: 1,
	outerPeriodS: 20,
	innerPeriodS: 2,
	outerDepth: 1,
	innerDepth: 1,
	seed: 42,
	...over,
});

const EFFECT_TYPES: EffectType[] = ['shimmer', 'caustics', 'clouds', 'storm', 'breathe', 'hueDrift', 'twinkle'];

const key = (t: number, c: Partial<Color>, i = 1, ease: Keyframe['ease'] = 'linear'): Keyframe => ({
	t,
	c: color(c.r ?? 0, c.g ?? 0, c.b ?? 0, c.w ?? 0, c.ww ?? 0),
	i,
	ease,
});

const sched = (over: Partial<Schedule> = {}): Schedule => ({
	version: 1,
	name: 't',
	transitionMs: 1000,
	timelines: [],
	effects: [],
	...over,
});

const redSched = (over: Partial<Schedule> = {}): Schedule =>
	sched({ timelines: [{ strip: 0, keys: [key(0, { r: 1 })] }], ...over });

/** Single rgb strip on channels 0..2 with 1 A per channel, gamma 1, 12 V. */
function rgbCfg(over: Partial<DeviceConfig> = {}): DeviceConfig {
	const strip = makeStrip(0, 'x', 'rgb', 0);
	strip.fullCurrentA = [1, 1, 1];
	return { ...defaultConfig(), strips: [strip], gamma: 1, supplyV: 12, powerBudgetW: 0, thermalDerateC: 70, ...over };
}

const WHITE_RGB = color(1, 1, 1);

// ------------------------------------------------------------------ sampleTimeline
describe('sampleTimeline', () => {
	it('returns black for empty keys', () => {
		expect(sampleTimeline([], 1234)).toEqual(color(0, 0, 0, 0, 0));
	});

	it('single key returns color x intensity at any time', () => {
		const k = key(5 * H, { r: 0.8, g: 0.4, w: 1 }, 0.5);
		expect(sampleTimeline([k], 0)).toEqual(color(0.4, 0.2, 0, 0.5, 0));
		expect(sampleTimeline([k], 70000)).toEqual(color(0.4, 0.2, 0, 0.5, 0));
	});

	const AB = [key(6 * H, { r: 0 }), key(18 * H, { r: 1 })];

	it('linear midpoint is exact', () => {
		expect(sampleTimeline(AB, 12 * H).r).toBeCloseTo(0.5, 12);
		expect(sampleTimeline(AB, 9 * H).r).toBeCloseTo(0.25, 12);
	});

	it('hits key colors exactly at key times', () => {
		expect(sampleTimeline(AB, 6 * H).r).toBe(0);
		expect(sampleTimeline(AB, 18 * H).r).toBe(1);
	});

	it('wraps across midnight: before first key interpolates from last key', () => {
		// last key (18h, r=1) -> first key (6h, r=0), span 12 h
		expect(sampleTimeline(AB, 0).r).toBeCloseTo(0.5, 12);
		expect(sampleTimeline(AB, 3 * H).r).toBeCloseTo(0.25, 12);
	});

	it('wraps across midnight: between last key and midnight', () => {
		expect(sampleTimeline(AB, 23 * H).r).toBeCloseTo(1 - 5 / 12, 12);
		expect(sampleTimeline(AB, 21 * H).r).toBeCloseTo(0.75, 12);
	});

	it('normalizes negative and out-of-range times of day', () => {
		const a = sampleTimeline(AB, 23 * H);
		expect(sampleTimeline(AB, -1 * H).r).toBeCloseTo(a.r, 12);
		expect(sampleTimeline(AB, DAY + 100).r).toBeCloseTo(sampleTimeline(AB, 100).r, 12);
		expect(sampleTimeline(AB, 3 * DAY + 12 * H).r).toBeCloseTo(0.5, 9);
	});

	it('step ease holds k0 until the next key', () => {
		const keys = [key(0, { r: 1 }, 1, 'step'), key(10000, { b: 1 }, 1, 'step')];
		expect(sampleTimeline(keys, 9999)).toEqual(color(1, 0, 0, 0, 0));
		expect(sampleTimeline(keys, 10000)).toEqual(color(0, 0, 1, 0, 0));
		expect(sampleTimeline(keys, 80000)).toEqual(color(0, 0, 1, 0, 0));
	});

	it('smooth ease uses smoothstep: f=0.15625 at 25% of the span', () => {
		const keys = [key(0, { r: 0 }, 1, 'smooth'), key(40000, { r: 1 }, 1, 'smooth')];
		expect(sampleTimeline(keys, 10000).r).toBeCloseTo(0.15625, 12);
		expect(sampleTimeline(keys, 20000).r).toBeCloseTo(0.5, 12);
		expect(sampleTimeline(keys, 30000).r).toBeCloseTo(1 - 0.15625, 12);
	});

	it('default ease (undefined) is smooth', () => {
		const keys: Keyframe[] = [
			{ t: 0, c: color(0, 0, 0, 0), i: 1 },
			{ t: 40000, c: color(1, 0, 0, 0), i: 1 },
		];
		expect(sampleTimeline(keys, 10000).r).toBeCloseTo(0.15625, 12);
	});

	it('interpolates intensity and scales the color by it', () => {
		const keys = [key(0, { r: 1, g: 1, b: 1, w: 1 }, 0), key(DAY / 2, { r: 1, g: 1, b: 1, w: 1 }, 1)];
		const c = sampleTimeline(keys, DAY / 4);
		expect(c.r).toBeCloseTo(0.5, 12);
		expect(c.w).toBeCloseTo(0.5, 12);
	});

	it('interpolates ww (missing ww treated as 0)', () => {
		const keys: Keyframe[] = [
			{ t: 0, c: { r: 0, g: 0, b: 0, w: 0 }, i: 1, ease: 'linear' },
			{ t: 1000, c: { r: 0, g: 0, b: 0, w: 0, ww: 1 }, i: 1, ease: 'linear' },
		];
		expect(sampleTimeline(keys, 500).ww).toBeCloseTo(0.5, 12);
	});

	it('two keys at the same time do not divide by zero', () => {
		const keys = [key(1000, { r: 1 }), key(1000, { r: 0 })];
		const c = sampleTimeline(keys, 5000);
		expect(Number.isFinite(c.r)).toBe(true);
	});
});

// ------------------------------------------------------------------ windowWeight
describe('windowWeight', () => {
	const win = (from: number, to: number, fadeS = 0): EffectWindow => ({ from, to, fadeS, strips: [], effect: fx() });

	it('from == to means all day (weight 1)', () => {
		expect(windowWeight(win(1000, 1000, 500), 0)).toBe(1);
		expect(windowWeight(win(1000, 1000, 500), 50000)).toBe(1);
	});

	it('inside is 1 and outside is 0 without fades', () => {
		const w = win(10 * H, 16 * H);
		expect(windowWeight(w, 12 * H)).toBe(1);
		expect(windowWeight(w, 10 * H)).toBe(1); // start inclusive
		expect(windowWeight(w, 16 * H)).toBe(0); // end exclusive
		expect(windowWeight(w, 9 * H)).toBe(0);
		expect(windowWeight(w, 20 * H)).toBe(0);
	});

	it('fade-in and fade-out edges are linear ramps', () => {
		const w = win(10 * H, 16 * H, 1000);
		expect(windowWeight(w, 10 * H)).toBe(0);
		expect(windowWeight(w, 10 * H + 250)).toBeCloseTo(0.25, 12);
		expect(windowWeight(w, 10 * H + 500)).toBeCloseTo(0.5, 12);
		expect(windowWeight(w, 10 * H + 1000)).toBe(1);
		expect(windowWeight(w, 13 * H)).toBe(1);
		expect(windowWeight(w, 16 * H - 500)).toBeCloseTo(0.5, 12);
		expect(windowWeight(w, 16 * H - 250)).toBeCloseTo(0.25, 12);
	});

	it('fade is clamped to half the window length', () => {
		const w = win(0, 1000, 10000); // fade -> 500
		expect(windowWeight(w, 250)).toBeCloseTo(0.5, 12);
		expect(windowWeight(w, 500)).toBeCloseTo(1, 12);
		expect(windowWeight(w, 750)).toBeCloseTo(0.5, 12);
	});

	it('handles windows that wrap midnight (21:00 -> 06:00)', () => {
		const w = win(21 * H, 6 * H);
		expect(windowWeight(w, 23 * H)).toBe(1);
		expect(windowWeight(w, 3 * H)).toBe(1);
		expect(windowWeight(w, 12 * H)).toBe(0);
		expect(windowWeight(w, 21 * H)).toBe(1); // start edge
		expect(windowWeight(w, 20 * H + 3599)).toBe(0);
		expect(windowWeight(w, 6 * H - 1)).toBe(1);
		expect(windowWeight(w, 6 * H)).toBe(0); // end edge
	});

	it('wrapping window with fades', () => {
		const w = win(21 * H, 6 * H, 1800);
		expect(windowWeight(w, 21 * H)).toBe(0);
		expect(windowWeight(w, 21 * H + 900)).toBeCloseTo(0.5, 12);
		expect(windowWeight(w, 0)).toBe(1);
		expect(windowWeight(w, 6 * H - 900)).toBeCloseTo(0.5, 12);
	});

	it('normalizes tod outside 0..DAY', () => {
		const w = win(21 * H, 6 * H);
		expect(windowWeight(w, -H)).toBe(1); // 23:00
		expect(windowWeight(w, DAY + 3 * H)).toBe(1);
	});
});

// ------------------------------------------------------------------ effectMod
describe('effectMod', () => {
	it("type 'none' is identity", () => {
		expect(effectMod(fx({ type: 'none' }), 12.3, 0, 1)).toEqual(MOD_IDENTITY);
	});

	it('L <= 0 is identity for every type', () => {
		for (const type of EFFECT_TYPES) {
			expect(effectMod(fx({ type }), 12.3, 2, 0)).toEqual(MOD_IDENTITY);
			expect(effectMod(fx({ type }), 12.3, 2, -0.5)).toEqual(MOD_IDENTITY);
		}
	});

	it('returns a fresh object (identity is not aliased)', () => {
		const m = effectMod(fx({ type: 'none' }), 0, 0, 1);
		expect(m).not.toBe(MOD_IDENTITY);
	});

	it('is deterministic for every type', () => {
		for (const type of EFFECT_TYPES) {
			for (const t of [0, 1.7, 33.3, 1234.5]) {
				const a = effectMod(fx({ type }), t, 3, 0.8);
				const b = effectMod(fx({ type }), t, 3, 0.8);
				expect(b).toEqual(a);
			}
		}
	});

	it('different strips get different phase', () => {
		for (const type of EFFECT_TYPES) {
			const a = effectMod(fx({ type }), 7.3, 0, 1);
			const b = effectMod(fx({ type }), 7.3, 1, 1);
			expect(a.bright !== b.bright || a.hue !== b.hue).toBe(true);
		}
	});

	it('bright stays finite and >= 0, white in 0..1 over a sweep', () => {
		for (const type of EFFECT_TYPES) {
			for (const level of [0.1, 0.5, 1]) {
				for (let strip = 0; strip < 4; strip++) {
					for (let t = 0; t < 300; t += 0.37) {
						const m = effectMod(fx({ type, level }), t, strip, level);
						expect(Number.isFinite(m.bright)).toBe(true);
						expect(Number.isFinite(m.hue)).toBe(true);
						expect(m.bright).toBeGreaterThanOrEqual(0);
						expect(m.white).toBeGreaterThanOrEqual(0);
						expect(m.white).toBeLessThanOrEqual(1);
					}
				}
			}
		}
	});

	it('breathe never brightens and only dims', () => {
		for (let t = 0; t < 100; t += 0.9) {
			const m = effectMod(fx({ type: 'breathe' }), t, 0, 1);
			expect(m.bright).toBeLessThanOrEqual(1);
			expect(m.bright).toBeGreaterThanOrEqual(0.2 - 1e-9); // 1 - 0.8*od
			expect(m.hue).toBe(0);
			expect(m.white).toBe(0);
		}
	});

	it('storm produces a flash somewhere, at the same instant for every strip', () => {
		const e = fx({ type: 'storm', innerPeriodS: 2 });
		let flashes = 0;
		for (let t = 0; t < 600; t += 0.05) {
			const w0 = effectMod(e, t, 0, 1).white;
			for (const s of [1, 5, 11]) expect(effectMod(e, t, s, 1).white).toBe(w0);
			if (w0 > 0) flashes++;
		}
		expect(flashes).toBeGreaterThan(0);
	});

	it('storm flash white is bounded by innerDepth', () => {
		const e = fx({ type: 'storm', innerDepth: 0.5 });
		let max = 0;
		for (let t = 0; t < 600; t += 0.02) max = Math.max(max, effectMod(e, t, 0, 1).white);
		expect(max).toBeGreaterThan(0);
		expect(max).toBeLessThanOrEqual(0.5);
	});

	it('non-storm effects never set white', () => {
		for (const type of EFFECT_TYPES.filter((t) => t !== 'storm')) {
			for (let t = 0; t < 50; t += 0.7) expect(effectMod(fx({ type }), t, 0, 1).white).toBe(0);
		}
	});

	it('speed scales the effect clock', () => {
		const a = effectMod(fx({ type: 'hueDrift', speed: 2 }), 5, 0, 1);
		const b = effectMod(fx({ type: 'hueDrift', speed: 1 }), 10, 0, 1);
		expect(a.bright).toBeCloseTo(b.bright, 12);
		expect(a.hue).toBeCloseTo(b.hue, 12);
	});
});

// ------------------------------------------------------------------ combineMods / applyMod
describe('combineMods', () => {
	it('multiplies bright, adds hue, screens white', () => {
		const a: EffectMod = { bright: 0.5, hue: 0.1, white: 0.5 };
		const b: EffectMod = { bright: 0.4, hue: 0.2, white: 0.5 };
		const c = combineMods(a, b);
		expect(c.bright).toBeCloseTo(0.2, 12);
		expect(c.hue).toBeCloseTo(0.3, 12);
		expect(c.white).toBeCloseTo(0.75, 12);
	});

	it('identity is neutral', () => {
		const a: EffectMod = { bright: 0.75, hue: 0.25, white: 0.25 };
		expect(combineMods(a, MOD_IDENTITY)).toEqual(a);
		expect(combineMods(MOD_IDENTITY, a)).toEqual(a);
	});
});

describe('applyMod', () => {
	it('identity leaves the color unchanged', () => {
		const c = color(0.2, 0.4, 0.6, 0.3, 0.1);
		expect(applyMod(c, MOD_IDENTITY)).toEqual(c);
	});

	it('missing ww becomes 0', () => {
		expect(applyMod({ r: 0, g: 0, b: 0, w: 0 }, MOD_IDENTITY).ww).toBe(0);
	});

	it('scales by bright and clamps to 0..1', () => {
		const c = applyMod(color(0.5, 0.8, 0.2, 0.4, 0.6), { bright: 2, hue: 0, white: 0 });
		expect(c).toEqual(color(1, 1, 0.4, 0.8, 1));
		expect(applyMod(color(1, 1, 1, 1, 1), { bright: -3, hue: 0, white: 0 })).toEqual(color(0, 0, 0, 0, 0));
	});

	it('hue rotation preserves gray', () => {
		const g = applyMod(color(0.5, 0.5, 0.5), { bright: 1, hue: 0.3, white: 0 });
		expect(g.r).toBeCloseTo(0.5, 12);
		expect(g.g).toBeCloseTo(0.5, 12);
		expect(g.b).toBeCloseTo(0.5, 12);
	});

	it('hue rotation by 1/3 turn cycles r -> g -> b, and a full turn is identity', () => {
		const c = applyMod(color(1, 0, 0), { bright: 1, hue: 1 / 3, white: 0 });
		expect(c.r).toBeCloseTo(0, 9);
		expect(c.g).toBeCloseTo(1, 9);
		expect(c.b).toBeCloseTo(0, 9);
		const full = applyMod(color(0.3, 0.6, 0.9), { bright: 1, hue: 1, white: 0 });
		expect(full.r).toBeCloseTo(0.3, 9);
		expect(full.g).toBeCloseTo(0.6, 9);
		expect(full.b).toBeCloseTo(0.9, 9);
	});

	it('hue rotation leaves w and ww alone', () => {
		const c = applyMod(color(1, 0, 0, 0.25, 0.5), { bright: 1, hue: 0.2, white: 0 });
		expect(c.w).toBe(0.25);
		expect(c.ww).toBe(0.5);
	});

	it('white mix adds to r, g, b, w but not ww', () => {
		const c = applyMod(color(0, 0, 0, 0, 0.2), { bright: 1, hue: 0, white: 0.5 });
		expect(c).toEqual(color(0.5, 0.5, 0.5, 0.5, 0.2));
		expect(applyMod(color(0.8, 0, 0), { bright: 1, hue: 0, white: 0.5 }).r).toBe(1);
	});
});

// ------------------------------------------------------------------ scheduleMod
describe('scheduleMod', () => {
	const e = fx({ type: 'breathe', level: 1 });
	const win = (over: Partial<EffectWindow> = {}): EffectWindow => ({ from: 0, to: 0, fadeS: 0, strips: [], effect: e, ...over });

	it('no windows is identity', () => {
		expect(scheduleMod([], 100, 5, 0, 1)).toEqual(MOD_IDENTITY);
	});

	it('honors the window.strips filter', () => {
		const w = win({ strips: [2] });
		expect(scheduleMod([w], 100, 5, 0, 1)).toEqual(MOD_IDENTITY);
		const m = scheduleMod([w], 100, 5, 2, 1);
		expect(m).toEqual(effectMod(e, 5, 2, 1));
		expect(m).not.toEqual(MOD_IDENTITY);
	});

	it('empty strips list applies to all strips', () => {
		for (const s of [0, 3, 15]) expect(scheduleMod([win()], 100, 5, s, 1)).toEqual(effectMod(e, 5, s, 1));
	});

	it('scales level by the window weight', () => {
		const w = win({ from: 0, to: 1000, fadeS: 1000 }); // fade 500
		expect(scheduleMod([w], 250, 7, 0, 1)).toEqual(effectMod(e, 7, 0, 0.5));
	});

	it('is identity outside the window', () => {
		const w = win({ from: 10 * H, to: 16 * H });
		expect(scheduleMod([w], 3 * H, 7, 0, 1)).toEqual(MOD_IDENTITY);
	});

	it('scales level by global effects level and clamps', () => {
		expect(scheduleMod([win()], 0, 7, 0, 0.5)).toEqual(effectMod(e, 7, 0, 0.5));
		expect(scheduleMod([win()], 0, 7, 0, 0)).toEqual(MOD_IDENTITY);
		const hot = win({ effect: fx({ type: 'breathe', level: 1 }) });
		expect(scheduleMod([hot], 0, 7, 0, 5)).toEqual(effectMod(hot.effect, 7, 0, 1));
	});

	it('combines multiple active windows', () => {
		const e2 = fx({ type: 'hueDrift', seed: 9 });
		const m = scheduleMod([win(), win({ effect: e2 })], 0, 3, 1, 1);
		expect(m).toEqual(combineMods(effectMod(e, 3, 1, 1), effectMod(e2, 3, 1, 1)));
	});
});

// ------------------------------------------------------------------ toChannels
describe('toChannels', () => {
	const c = color(0.1, 0.2, 0.3, 0.1, 0.2);

	it('white uses w + ww + luma', () => {
		const luma = 0.2126 * 0.1 + 0.7152 * 0.2 + 0.0722 * 0.3;
		const [v] = toChannels('white', c);
		expect(v).toBeCloseTo(0.1 + 0.2 + luma, 12);
		expect(toChannels('white', color(0, 0, 0, 0.7))).toEqual([0.7]);
		expect(toChannels('white', color(1, 1, 1))).toEqual([1]);
	});

	it('rgb folds w and ww', () => {
		const ch = toChannels('rgb', c);
		expect(ch).toHaveLength(3);
		expect(ch[0]).toBeCloseTo(0.1 + 0.1 + 0.2, 12);
		expect(ch[1]).toBeCloseTo(0.2 + 0.1 + 0.75 * 0.2, 12);
		expect(ch[2]).toBeCloseTo(0.3 + 0.1 + 0.45 * 0.2, 12);
	});

	it('rgbw folds ww into W', () => {
		const ch = toChannels('rgbw', c);
		expect(ch).toHaveLength(4);
		expect(ch[0]).toBeCloseTo(0.1, 12);
		expect(ch[1]).toBeCloseTo(0.2, 12);
		expect(ch[2]).toBeCloseTo(0.3, 12);
		expect(ch[3]).toBeCloseTo(0.3, 12);
	});

	it('rgbww has 5 channels', () => {
		expect(toChannels('rgbww', c)).toEqual([0.1, 0.2, 0.3, 0.1, 0.2]);
	});

	it('clamps to 0..1', () => {
		expect(toChannels('rgb', color(0.9, 0.9, 0.9, 0.5, 0.5))).toEqual([1, 1, 1]);
		expect(toChannels('rgbw', color(2, -1, 0.5, 0.8, 0.8))).toEqual([1, 0, 0.5, 1]);
		expect(toChannels('rgbww', color(2, -1, 0.5, 1.5, 3))).toEqual([1, 0, 0.5, 1, 1]);
		expect(toChannels('white', color(1, 1, 1, 1, 1))).toEqual([1]);
	});

	it('treats missing ww as 0', () => {
		expect(toChannels('rgbw', { r: 0, g: 0, b: 0, w: 0.4 })[3]).toBeCloseTo(0.4, 12);
		expect(toChannels('rgbww', { r: 0, g: 0, b: 0, w: 0.4 })[4]).toBe(0);
	});
});

// ------------------------------------------------------------------ computeOutputs
describe('computeOutputs', () => {
	it('applies gamma and maxDuty', () => {
		const cfg = rgbCfg({ gamma: 2 });
		cfg.strips[0].maxDuty = 0.8;
		const out = computeOutputs(cfg, [color(0.5, 1, 0)], 1, null, 16);
		expect(out.duties[0][0]).toBeCloseTo(0.25 * 0.8, 12);
		expect(out.duties[0][1]).toBeCloseTo(0.8, 12);
		expect(out.duties[0][2]).toBe(0);
		expect(out.pwm[0]).toBe(Math.round(0.2 * 4095));
		expect(out.pwm[1]).toBe(Math.round(0.8 * 4095));
		expect(out.limitScale).toBe(1);
	});

	it('master scales the color before gamma', () => {
		const cfg = rgbCfg({ gamma: 2 });
		const out = computeOutputs(cfg, [WHITE_RGB], 0.5, null, 16);
		expect(out.duties[0][0]).toBeCloseTo(0.25, 12);
		const clamped = computeOutputs(cfg, [WHITE_RGB], 5, null, 16);
		expect(clamped.duties[0][0]).toBeCloseTo(1, 12);
	});

	it('places pwm by global channel index at 12 bits', () => {
		const cfg = rgbCfg();
		cfg.strips[0].channels = [20, 21, 22];
		const out = computeOutputs(cfg, [color(1, 0.5, 0)], 1, null, 32);
		expect(out.pwm).toHaveLength(32);
		expect(out.pwm[20]).toBe(4095);
		expect(out.pwm[21]).toBe(Math.round(0.5 * 4095));
		expect(out.pwm[22]).toBe(0);
		expect(out.pwm.filter((v) => v !== 0)).toHaveLength(2);
	});

	it('ignores channels outside the channel count', () => {
		const cfg = rgbCfg();
		cfg.strips[0].channels = [30, 31, 32];
		const out = computeOutputs(cfg, [WHITE_RGB], 1, null, 32);
		expect(out.pwm[30]).toBe(4095);
		expect(out.pwm[31]).toBe(4095);
		expect(out.pwm).toHaveLength(32);
	});

	it('uses the strip id as index into rendered; missing -> black', () => {
		const cfg = rgbCfg();
		cfg.strips[0].id = 3;
		const out = computeOutputs(cfg, [WHITE_RGB], 1, null, 16);
		expect(out.pwm.slice(0, 3)).toEqual([0, 0, 0]);
	});

	it('disabled strip outputs zero', () => {
		const cfg = rgbCfg();
		cfg.strips[0].enabled = false;
		const out = computeOutputs(cfg, [WHITE_RGB], 1, null, 16);
		expect(out.duties[0]).toEqual([]);
		expect(out.pwm.every((v) => v === 0)).toBe(true);
		expect(out.powerW).toBe(0);
	});

	it('reports watts = duty x amps x supplyV when under budget', () => {
		const out = computeOutputs(rgbCfg({ powerBudgetW: 100 }), [WHITE_RGB], 1, null, 16);
		expect(out.powerW).toBeCloseTo(36, 9);
		expect(out.limitScale).toBe(1);
	});

	it('budget 0 means no limit', () => {
		const out = computeOutputs(rgbCfg({ powerBudgetW: 0 }), [WHITE_RGB], 1, null, 16);
		expect(out.limitScale).toBe(1);
	});

	it('scales down to the power budget', () => {
		const out = computeOutputs(rgbCfg({ powerBudgetW: 18 }), [WHITE_RGB], 1, null, 16);
		expect(out.limitScale).toBeCloseTo(0.5, 12);
		expect(out.powerW).toBeCloseTo(18, 9);
		expect(out.duties[0]).toEqual([0.5, 0.5, 0.5]);
		expect(out.pwm.slice(0, 3)).toEqual([2048, 2048, 2048]);
	});

	it('thermal derate: 1 at the threshold, 0.5 at +7.5, 0 at +15, none when null', () => {
		const cfg = rgbCfg({ thermalDerateC: 70 });
		const at = (t: number | null) => computeOutputs(cfg, [WHITE_RGB], 1, t, 16);
		expect(at(null).limitScale).toBe(1);
		expect(at(25).limitScale).toBe(1);
		expect(at(70).limitScale).toBe(1);
		expect(at(77.5).limitScale).toBeCloseTo(0.5, 12);
		expect(at(77.5).pwm[0]).toBe(2048);
		expect(at(85).limitScale).toBe(0);
		expect(at(85).pwm.every((v) => v === 0)).toBe(true);
		expect(at(120).limitScale).toBe(0);
		expect(at(77.5).powerW).toBeCloseTo(18, 9);
	});

	it('uses the smaller of budget and thermal scale', () => {
		const cfg = rgbCfg({ powerBudgetW: 18, thermalDerateC: 70 }); // budget -> 0.5
		expect(computeOutputs(cfg, [WHITE_RGB], 1, 73, 16).limitScale).toBeCloseTo(0.5, 12); // thermal 0.8
		expect(computeOutputs(cfg, [WHITE_RGB], 1, 80.5, 16).limitScale).toBeCloseTo(0.3, 12); // thermal 0.3
	});
});

// ------------------------------------------------------------------ Engine
describe('Engine', () => {
	const cfg = defaultConfig();
	const run = (e: Engine, ms: number, step = 20, t0 = 0) => {
		for (let t = 0; t < ms; t += step) e.frame(step, t0 + t / 1000);
	};

	it('starts from defaultEngineState with black buffers', () => {
		const e = new Engine(cfg, sched());
		expect(e.state).toEqual(defaultEngineState());
		expect(e.base).toHaveLength(16);
		expect(e.rendered).toHaveLength(16);
		expect(e.targets).toHaveLength(16);
		for (const c of [...e.base, ...e.rendered, ...e.targets]) expect(c).toEqual(color(0, 0, 0, 0, 0));
	});

	it('accepts a partial initial state', () => {
		const e = new Engine(cfg, sched(), { master: 0.4, mode: 'static' });
		expect(e.state.master).toBe(0.4);
		expect(e.state.mode).toBe('static');
		expect(e.state.power).toBe(true);
	});

	it('schedule mode: tick sets targets from sampleTimeline', () => {
		const keys = [key(0, { r: 1 }), key(12 * H, { b: 1 })];
		const e = new Engine(cfg, sched({ timelines: [{ strip: 0, keys }] }));
		e.tick(6 * H, 0);
		expect(e.targets[0]).toEqual(sampleTimeline(keys, 6 * H));
		expect(e.targets[0].r).toBeCloseTo(0.5, 12);
		expect(e.targets[0].b).toBeCloseTo(0.5, 12);
		expect(e.targets[1]).toEqual(color(0, 0, 0, 0, 0)); // no timeline -> black
	});

	it('slews from black to target over transitionMs with smoothstep', () => {
		const e = new Engine(cfg, redSched({ transitionMs: 1000 }));
		e.tick(0, 0);
		e.frame(250, 0);
		expect(e.base[0].r).toBeCloseTo(0.15625, 12);
		e.frame(250, 0.25);
		expect(e.base[0].r).toBeCloseTo(0.5, 12);
		e.frame(250, 0.5);
		expect(e.base[0].r).toBeCloseTo(1 - 0.15625, 12);
		e.frame(250, 0.75);
		expect(e.base[0].r).toBe(1);
		e.frame(500, 1);
		expect(e.base[0].r).toBe(1); // stays put after completion
		expect(e.rendered[0].r).toBe(1);
	});

	it('does not restart the slew when the target is unchanged', () => {
		const e = new Engine(cfg, redSched({ transitionMs: 1000 }));
		e.tick(0, 0);
		e.frame(500, 0);
		e.tick(1, 1000);
		e.frame(500, 0.5);
		expect(e.base[0].r).toBe(1);
	});

	it('slew durations of 0 ms are floored to 1 ms', () => {
		const e = new Engine(cfg, redSched({ transitionMs: 0 }));
		e.tick(0, 0);
		e.frame(1, 0);
		expect(e.base[0].r).toBe(1);
	});

	it('static patch switches to static mode with STATIC_FADE_MS', () => {
		const e = new Engine(cfg, redSched());
		e.patch({ static: [{ strip: 1, c: color(1, 1, 1), i: 0.5 }] });
		expect(e.state.mode).toBe('static');
		e.tick(0, 0);
		expect(e.targets[1]).toEqual(color(0.5, 0.5, 0.5, 0, 0));
		expect(e.targets[0]).toEqual(color(0, 0, 0, 0, 0)); // schedule ignored
		e.frame(STATIC_FADE_MS / 2, 0);
		expect(e.base[1].r).toBeCloseTo(0.25, 12);
		e.frame(STATIC_FADE_MS / 2, 0.4);
		expect(e.base[1].r).toBeCloseTo(0.5, 12);
	});

	it('static patch replaces an existing strip entry', () => {
		const e = new Engine(cfg, sched());
		e.patch({ static: [{ strip: 1, c: color(1, 0, 0), i: 1 }] });
		e.patch({ static: [{ strip: 1, c: color(0, 1, 0), i: 1 }] });
		expect(e.state.static).toHaveLength(1);
		expect(e.state.static[0].c.g).toBe(1);
	});

	it('static patch does not leave mode off, but an explicit mode wins', () => {
		const e = new Engine(cfg, sched(), { mode: 'off' });
		e.patch({ static: [{ strip: 0, c: color(1), i: 1 }] });
		expect(e.state.mode).toBe('off');
		const e2 = new Engine(cfg, sched());
		e2.patch({ static: [{ strip: 0, c: color(1), i: 1 }], mode: 'schedule' });
		expect(e2.state.mode).toBe('schedule');
	});

	it('patch clamps master and effectsLevel', () => {
		const e = new Engine(cfg, sched());
		e.patch({ master: 3, effectsLevel: -1 });
		expect(e.state.master).toBe(1);
		expect(e.state.effectsLevel).toBe(0);
	});

	it('power off fades to black over POWER_FADE_MS', () => {
		const e = new Engine(cfg, redSched({ transitionMs: 100 }));
		e.tick(0, 0);
		run(e, 200);
		expect(e.rendered[0].r).toBe(1);
		e.patch({ power: false }, 1000);
		e.tick(1, 1000);
		expect(e.targets[0]).toEqual(color(0, 0, 0, 0, 0));
		e.frame(20, 1);
		expect(e.rendered[0].r).toBeGreaterThan(0.99);
		expect(e.rendered[0].r).toBeLessThan(1);
		run(e, POWER_FADE_MS, 20, 1);
		expect(e.rendered[0]).toEqual(color(0, 0, 0, 0, 0));
	});

	it('power off then on returns to the schedule color', () => {
		const e = new Engine(cfg, redSched({ transitionMs: 100 }));
		e.tick(0, 0);
		run(e, 200);
		e.patch({ power: false }, 1000);
		e.tick(1, 1000);
		run(e, POWER_FADE_MS);
		e.patch({ power: true }, 3000);
		e.tick(2, 3000);
		run(e, POWER_FADE_MS);
		expect(e.rendered[0].r).toBe(1);
	});

	it("mode 'off' targets black", () => {
		const e = new Engine(cfg, redSched({ transitionMs: 100 }));
		e.tick(0, 0);
		run(e, 200);
		e.patch({ mode: 'off' });
		e.tick(1, 1000);
		expect(e.targets[0]).toEqual(color(0, 0, 0, 0, 0));
		run(e, STATIC_FADE_MS);
		expect(e.rendered[0]).toEqual(color(0, 0, 0, 0, 0));
	});

	it('outputs() uses master only while power is on', () => {
		const e = new Engine(cfg, redSched({ transitionMs: 100 }), { master: 0.5 });
		e.tick(0, 0);
		run(e, 200);
		const on = e.outputs(null, 16);
		expect(on.pwm[3]).toBeGreaterThan(0); // white strip uses channel 3
		expect(on.pwm[0]).toBe(0);
		const full = computeOutputs(cfg, e.rendered, 0.5, null, 16);
		expect(on.pwm).toEqual(full.pwm);
	});

	describe('preview', () => {
		const prev = (tod: number, speed = 1, timeoutS = 0) => ({ tod, speed, timeoutS });

		it('enters preview mode and advances simTod by dt*speed per frame', () => {
			const e = new Engine(cfg, sched());
			e.patch({ preview: prev(3 * H, 10) }, 0);
			expect(e.state.mode).toBe('preview');
			expect(e.state.preview?.simTod).toBe(3 * H);
			expect(e.state.preview?.prevMode).toBe('schedule');
			e.frame(1000, 0);
			expect(e.state.preview?.simTod).toBeCloseTo(3 * H + 10, 9);
			e.frame(500, 1);
			expect(e.state.preview?.simTod).toBeCloseTo(3 * H + 15, 9);
		});

		it('wraps simTod at 86400', () => {
			const e = new Engine(cfg, sched());
			e.patch({ preview: prev(DAY - 5, 1) }, 0);
			e.frame(10000, 0);
			expect(e.state.preview?.simTod).toBeCloseTo(5, 9);
		});

		it('ticks sample the schedule at the simulated time and use PREVIEW_FADE_MS', () => {
			const keys = [key(0, { r: 1 }), key(12 * H, { b: 1 })];
			const e = new Engine(cfg, sched({ transitionMs: 5000, timelines: [{ strip: 0, keys }] }));
			e.patch({ preview: prev(6 * H, 1) }, 0);
			e.tick(20 * H, 0);
			expect(e.targets[0].r).toBeCloseTo(0.5, 12);
			e.frame(250, 0);
			expect(e.base[0].r).toBeCloseTo(0.5, 6); // done after PREVIEW_FADE_MS (250 ms)
		});

		it('preview: null restores the previous mode', () => {
			const e = new Engine(cfg, sched(), { mode: 'static' });
			e.patch({ preview: prev(0) }, 0);
			expect(e.state.mode).toBe('preview');
			e.patch({ preview: null }, 0);
			expect(e.state.mode).toBe('static');
			expect(e.state.preview).toBeNull();
		});

		it('a second preview keeps the original prevMode', () => {
			const e = new Engine(cfg, sched(), { mode: 'static' });
			e.patch({ preview: prev(0) }, 0);
			e.patch({ preview: prev(100) }, 0);
			e.patch({ preview: null }, 0);
			expect(e.state.mode).toBe('static');
		});

		it('an explicit mode patch cancels the preview', () => {
			const e = new Engine(cfg, sched());
			e.patch({ preview: prev(0) }, 0);
			e.patch({ mode: 'off' });
			expect(e.state.mode).toBe('off');
			expect(e.state.preview).toBeNull();
		});

		it('auto-times-out after timeoutS on a later tick', () => {
			const e = new Engine(cfg, sched(), { mode: 'static' });
			e.patch({ preview: prev(0, 1, 5) }, 0);
			e.tick(0, 5000);
			expect(e.state.mode).toBe('preview'); // not strictly past the timeout yet
			e.tick(0, 5001);
			expect(e.state.mode).toBe('static');
			expect(e.state.preview).toBeNull();
		});

		it('timeoutS 0 means 600 s', () => {
			const e = new Engine(cfg, sched());
			e.patch({ preview: prev(0, 1, 0) }, 0);
			e.tick(0, 599000);
			expect(e.state.mode).toBe('preview');
			e.tick(0, 600000);
			expect(e.state.mode).toBe('preview');
			e.tick(0, 600001);
			expect(e.state.mode).toBe('schedule');
		});
	});

	describe('effects', () => {
		const effSched = () =>
			sched({
				transitionMs: 100,
				timelines: [{ strip: 0, keys: [key(0, { r: 0.5, g: 0.5, b: 0.5 })] }],
				effects: [{ from: 0, to: 0, fadeS: 0, strips: [], effect: fx({ type: 'breathe' }) }],
			});

		it('effects disabled -> rendered equals base', () => {
			const e = new Engine(cfg, effSched(), { effectsEnabled: false });
			e.tick(0, 0);
			for (let t = 0; t < 400; t += 20) {
				e.frame(20, t / 1000);
				for (let s = 0; s < 16; s++) expect(e.rendered[s]).toEqual(e.base[s]);
			}
		});

		it('effects enabled modulate the base', () => {
			const e = new Engine(cfg, effSched());
			e.tick(0, 0);
			run(e, 500);
			let differs = false;
			for (let t = 0; t < 30; t += 0.5) {
				e.frame(20, t);
				if (e.rendered[0].r !== e.base[0].r) differs = true;
			}
			expect(differs).toBe(true);
		});

		it('effectsLevel 0 gives rendered == base', () => {
			const e = new Engine(cfg, effSched(), { effectsLevel: 0 });
			e.tick(0, 0);
			run(e, 300);
			expect(e.rendered[0]).toEqual(e.base[0]);
		});

		it('static mode uses staticEffect', () => {
			const e = new Engine(cfg, sched());
			e.patch({ static: [{ strip: 0, c: color(0.5, 0.5, 0.5), i: 1 }], staticEffect: fx({ type: 'breathe' }) });
			e.tick(0, 0);
			run(e, STATIC_FADE_MS + 20);
			let differs = false;
			for (let t = 0; t < 30; t += 0.5) {
				e.frame(20, t);
				if (e.rendered[0].r !== e.base[0].r) differs = true;
			}
			expect(differs).toBe(true);
		});
	});
});

// ------------------------------------------------------------------ previewAt
describe('previewAt', () => {
	const keys = [key(0, { r: 0.2, g: 0.4 }), key(12 * H, { b: 0.8, w: 0.5 })];

	it('matches sampleTimeline when there are no effects', () => {
		const s = sched({ timelines: [{ strip: 2, keys }] });
		for (const tod of [0, H, 6 * H, 13 * H, 23 * H]) {
			expect(previewAt(s, 2, tod, 12.5)).toEqual(sampleTimeline(keys, tod));
		}
	});

	it('matches sampleTimeline when no effect window applies', () => {
		const s = sched({
			timelines: [{ strip: 2, keys }],
			effects: [
				{ from: 10 * H, to: 16 * H, fadeS: 0, strips: [], effect: fx() },
				{ from: 0, to: 0, fadeS: 0, strips: [5], effect: fx() },
			],
		});
		expect(previewAt(s, 2, 3 * H, 9)).toEqual(sampleTimeline(keys, 3 * H));
	});

	it('applies effects when a window is active', () => {
		const e = fx({ type: 'breathe' });
		const s = sched({
			timelines: [{ strip: 0, keys: [key(0, { r: 0.5, g: 0.5, b: 0.5 })] }],
			effects: [{ from: 0, to: 0, fadeS: 0, strips: [], effect: e }],
		});
		const expected = applyMod(sampleTimeline(s.timelines[0].keys, 100), effectMod(e, 7, 0, 1));
		expect(previewAt(s, 0, 100, 7)).toEqual(expected);
		expect(previewAt(s, 0, 100, 7, 0)).toEqual(sampleTimeline(s.timelines[0].keys, 100));
	});

	it('returns black for a strip with no timeline', () => {
		expect(previewAt(sched(), 3, 100, 0)).toEqual(color(0, 0, 0, 0, 0));
	});
});

// ------------------------------------------------------------------ defaults
describe('estimateChannelCurrentA', () => {
	it('computes groups of 3 LEDs at 20 mA', () => {
		expect(estimateChannelCurrentA(48, 1)).toBeCloseTo(0.32, 12); // 48 LEDs -> 16 groups
		expect(estimateChannelCurrentA(48, 2)).toBeCloseTo(0.64, 12); // 96 LEDs -> 32 groups
		expect(estimateChannelCurrentA(10, 1)).toBeCloseTo(0.08, 12); // ceil(10/3) = 4 groups
		expect(estimateChannelCurrentA(48, 1, 40)).toBeCloseTo(0.64, 12);
		expect(estimateChannelCurrentA(0, 1)).toBe(0);
	});
});

describe('makeStrip', () => {
	it('white strip uses the W pin (firstChannel + 3)', () => {
		const s = makeStrip(0, 'w', 'white', 4);
		expect(s.channels).toEqual([7]);
		expect(s.fullCurrentA).toHaveLength(1);
	});

	it('channel counts per type, starting at firstChannel', () => {
		expect(makeStrip(1, 'a', 'rgb', 4).channels).toEqual([4, 5, 6]);
		expect(makeStrip(2, 'b', 'rgbw', 8).channels).toEqual([8, 9, 10, 11]);
		expect(makeStrip(3, 'c', 'rgbww', 12).channels).toEqual([12, 13, 14, 15, 16]);
	});

	it('fills defaults and per-channel current', () => {
		const s = makeStrip(5, 'name', 'rgbw', 0, 48, 2);
		expect(s).toMatchObject({ id: 5, name: 'name', type: 'rgbw', enabled: true, lengthIn: 48, ledsPerIn: 2, maxDuty: 1 });
		expect(s.fullCurrentA).toEqual([0.64, 0.64, 0.64, 0.64]);
	});
});

describe('defaultConfig', () => {
	it('describes the four-strip default panel', () => {
		const c = defaultConfig();
		expect(c.name).toBe('AquaLight');
		expect(c.strips.map((s) => s.type)).toEqual(['white', 'rgb', 'rgbw', 'rgbw']);
		expect(c.strips.map((s) => s.channels)).toEqual([[3], [4, 5, 6], [8, 9, 10, 11], [12, 13, 14, 15]]);
		expect(c.strips.map((s) => s.id)).toEqual([0, 1, 2, 3]);
		expect(c.gamma).toBe(2.2);
		expect(c.frameHz).toBe(50);
		expect(c.tickMs).toBe(1000);
		expect(c.powerBudgetW).toBe(0);
		expect(c.thermalDerateC).toBe(70);
		expect(defaultConfig('X').name).toBe('X');
	});

	it('channels never collide', () => {
		const all = defaultConfig().strips.flatMap((s) => s.channels);
		expect(new Set(all).size).toBe(all.length);
	});
});

// ------------------------------------------------------------------ drive voltage model (rev F)
describe('drive voltage model', () => {
	it('driveGain is 1 at 12 V, linear above vf, 0 at or below vf', () => {
		expect(driveGain(12, 9)).toBe(1);
		expect(driveGain(12, 6)).toBe(1);
		expect(driveGain(13, 9)).toBeCloseTo(4 / 3, 12);
		expect(driveGain(13, 6)).toBeCloseTo(7 / 6, 12);
		expect(driveGain(9, 9)).toBe(0);
		expect(driveGain(5, 6)).toBe(0);
	});

	it('colorCompFactor = gain_R / gain_c, capped at 1', () => {
		expect(colorCompFactor(12, 12)).toBe(1);
		expect(colorCompFactor(13, 13)).toBeCloseTo((7 / 6) / (4 / 3), 12);
		expect(colorCompFactor(11.5, 11.5)).toBe(1);
		expect(colorCompFactor(13, 8)).toBe(1);
	});

	it('no moduleV = rev E behavior (supplyV watts, no balance)', () => {
		const cfg = rgbCfg({ supplyV: 12 });
		const a = computeOutputs(cfg, [WHITE_RGB], 1, null, 16);
		const b = computeOutputs(cfg, [WHITE_RGB], 1, null, 16, [null]);
		expect(b).toEqual(a);
		expect(a.powerW).toBeCloseTo(36, 9);
	});

	it('at 12 V measured the result equals the 12 V supply result', () => {
		const cfg = rgbCfg({ supplyV: 12 });
		const a = computeOutputs(cfg, [WHITE_RGB], 1, null, 16);
		const b = computeOutputs(cfg, [WHITE_RGB], 1, null, 16, [12]);
		expect(b.pwm).toEqual(a.pwm);
		expect(b.powerW).toBeCloseTo(a.powerW, 9);
	});

	it('balances G/B against red at 13 V and uses the gained current for watts', () => {
		const cfg = rgbCfg();
		const out = computeOutputs(cfg, [WHITE_RGB], 1, null, 16, [13]);
		const f = (7 / 6) / (4 / 3);
		expect(out.duties[0][0]).toBe(1);
		expect(out.duties[0][1]).toBeCloseTo(f, 12);
		expect(out.duties[0][2]).toBeCloseTo(f, 12);
		// red: 1 A x 7/6 x 13 V; G, B: f x 1 A x 4/3 x 13 V (= red each)
		expect(out.powerW).toBeCloseTo(3 * (7 / 6) * 13, 9);
	});

	it('colorComp false keeps the duties and reports the higher current', () => {
		const cfg = rgbCfg({ drive: { mode: 'manual', setV: 13, maxV: 13, colorComp: false, iLimitA: 6 } });
		const out = computeOutputs(cfg, [WHITE_RGB], 1, null, 16, [13]);
		expect(out.duties[0]).toEqual([1, 1, 1]);
		expect(out.powerW).toBeCloseTo(((7 / 6) + 2 * (4 / 3)) * 13, 9);
	});

	it('white strips have no red reference: no balance', () => {
		const s = makeStrip(0, 'w', 'white', 0);
		s.fullCurrentA = [1];
		const cfg = { ...defaultConfig(), strips: [s], gamma: 1 };
		const out = computeOutputs(cfg, [color(0, 0, 0, 1)], 1, null, 16, [13]);
		expect(out.duties[0]).toEqual([1]);
		expect(out.powerW).toBeCloseTo((4 / 3) * 13, 9);
	});

	it('maps channels to modules by floor(ch / 16)', () => {
		const cfg = rgbCfg();
		cfg.strips[0].channels = [16, 17, 18];
		const out = computeOutputs(cfg, [WHITE_RGB], 1, null, 32, [null, 13]);
		expect(out.duties[0][1]).toBeLessThan(1);
		const fixed = computeOutputs(cfg, [WHITE_RGB], 1, null, 32, [13, null]);
		expect(fixed.duties[0]).toEqual([1, 1, 1]);
	});
});
