import { describe, expect, it } from 'vitest';
import { type DeviceConfig, type DeviceState, defaultConfig } from '../core/shared';
import { captureColorSet, colorSetPatch, colorSetSchedule, convertColor, matchStrips, sameName } from './color-sets';

const red = { r: 1, g: 0, b: 0, w: 0, ww: 0 };

function staticState(cfg: DeviceConfig): DeviceState {
	return {
		mode: 'static',
		static: cfg.strips.map((s, k) => ({ strip: s.id, c: s.type === 'white' ? { r: 0, g: 0, b: 0, w: 1, ww: 0 } : red, i: [0.25, 0.5, 0.75, 1][k % 4] })),
		staticEffect: { type: 'shimmer', level: 0.4, hueVar: 0, speed: 1, outerPeriodS: 60, innerPeriodS: 5, outerDepth: 0.3, innerDepth: 0.2, seed: 1 },
		strips: [],
	} as unknown as DeviceState;
}

describe('color sets', () => {
	const cfg = defaultConfig();
	const enabled = cfg.strips.filter((s) => s.enabled);

	it('capture -> patch round-trips on the same tank', () => {
		const st = staticState(cfg);
		const set = captureColorSet('  Reef  ', st, cfg);
		expect(set.name).toBe('Reef');
		expect(set.strips).toHaveLength(enabled.length);
		expect(set.effect?.type).toBe('shimmer');
		const p = colorSetPatch(set, cfg);
		expect(p.mode).toBe('static');
		expect(p.staticEffect?.type).toBe('shimmer');
		for (const e of p.static!) expect(e).toEqual(st.static.find((x) => x.strip === e.strip));
	});

	it('does not keep the effect outside static mode', () => {
		const st = { ...staticState(cfg), mode: 'schedule' } as DeviceState;
		expect(captureColorSet('x', st, cfg).effect).toBeNull();
		expect(colorSetPatch(captureColorSet('x', st, cfg), cfg).staticEffect).toBeUndefined();
	});

	it('matches strips by type and front-to-back order on another tank', () => {
		const set = captureColorSet('x', staticState(cfg), cfg);
		const other: DeviceConfig = { ...cfg, strips: [...enabled].reverse().map((s, k) => ({ ...s, id: 10 + k, position: k })) };
		const m = matchStrips(set, other.strips);
		for (const t of other.strips) expect(m.get(t.id)!.type).toBe(t.type);
	});

	it('converts colors between strip types', () => {
		expect(convertColor({ r: 0.2, g: 0, b: 0.5, w: 0.5 }, 'rgb')).toEqual({ r: 0.7, g: 0.5, b: 1, w: 0, ww: 0 });
		expect(convertColor(red, 'white')).toEqual({ r: 0, g: 0, b: 0, w: 1, ww: 0 });
		expect(convertColor({ r: 0, g: 0, b: 0, w: 0.3, ww: 0.4 }, 'rgbw').w).toBeCloseTo(0.7);
	});

	it('builds an all-day schedule with the saved effect', () => {
		const s = colorSetSchedule(captureColorSet('Night', staticState(cfg), cfg), cfg);
		expect(s.name).toBe('Night');
		expect(s.timelines).toHaveLength(enabled.length);
		expect(s.timelines.every((t) => t.keys.length === 1 && t.keys[0].t === 0)).toBe(true);
		expect(s.effects).toHaveLength(1);
	});

	it('compares names without case or spaces', () => {
		expect(sameName(' Reef Noon', 'reef noon ')).toBe(true);
	});
});
