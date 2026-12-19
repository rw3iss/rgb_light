import {
	addKey,
	addWindow,
	copyKey,
	ensureTimelines,
	formatTod,
	moveKey,
	moveWindow,
	parseTod,
	pasteKey,
	removeKey,
	removeWindow,
	resizeWindow,
	setColorAt,
	updateKey,
	updateWindow,
	windowSegments,
} from './keyframe-ops';
import { MAX_KEYS_PER_STRIP, defaultConfig, sampleTimeline, type Schedule } from '../core/shared';

const H = 3600;
const base = (): Schedule => ({
	version: 1,
	name: 'test',
	transitionMs: 2000,
	timelines: [
		{
			strip: 0,
			keys: [
				{ t: 0, c: { r: 0, g: 0, b: 0, w: 0, ww: 0 }, i: 0, ease: 'linear' },
				{ t: 12 * H, c: { r: 0, g: 0, b: 0, w: 1, ww: 0 }, i: 1, ease: 'linear' },
			],
		},
	],
	effects: [],
});

describe('formatTod / parseTod', () => {
	it('formats HH:MM', () => {
		expect(formatTod(0)).toBe('00:00');
		expect(formatTod(13 * H + 5 * 60 + 59)).toBe('13:05');
		expect(formatTod(86400 + 60)).toBe('00:01');
	});
	it('parses and rejects', () => {
		expect(parseTod('07:30')).toBe(7 * H + 30 * 60);
		expect(parseTod('7:30:15')).toBe(7 * H + 30 * 60 + 15);
		expect(parseTod('24:00')).toBe(86399);
		expect(parseTod('25:00')).toBeNull();
		expect(parseTod('12:60')).toBeNull();
		expect(parseTod('noon')).toBeNull();
	});
});

describe('addKey', () => {
	it('samples the curve when no color is given so the output does not change', () => {
		const s = base();
		const r = addKey(s, 0, 6 * H + 20);
		expect(r.index).toBe(1);
		const k = r.schedule.timelines[0].keys[1];
		expect(k.t).toBe(6 * H); // snapped to minute
		const before = sampleTimeline(s.timelines[0].keys, 6 * H);
		const after = sampleTimeline(r.schedule.timelines[0].keys, 6 * H);
		expect(after.w).toBeCloseTo(before.w, 3);
		expect(s.timelines[0].keys.length).toBe(2); // immutable
	});
	it('uses the given color and avoids duplicate times', () => {
		const r = addKey(base(), 0, 12 * H, { r: 1, g: 0, b: 0, w: 0 }, 0.5);
		expect(r.schedule.timelines[0].keys.map((k) => k.t)).toEqual([0, 12 * H, 12 * H + 60]);
		expect(r.index).toBe(2);
		expect(r.schedule.timelines[0].keys[2].i).toBe(0.5);
	});
	it('creates a timeline for a strip without one', () => {
		const r = addKey(base(), 3, 100);
		expect(r.schedule.timelines.find((t) => t.strip === 3)!.keys.length).toBe(1);
	});
	it('enforces the key limit', () => {
		let s = base();
		for (let n = 0; n < MAX_KEYS_PER_STRIP; n++) s = addKey(s, 0, 600 * n + 300).schedule;
		expect(s.timelines[0].keys.length).toBe(MAX_KEYS_PER_STRIP);
		const r = addKey(s, 0, 80000);
		expect(r.index).toBe(-1);
		expect(r.schedule).toBe(s);
	});
});

describe('removeKey', () => {
	it('removes a key but never the last one', () => {
		const s1 = removeKey(base(), 0, 1);
		expect(s1.timelines[0].keys.length).toBe(1);
		const s2 = removeKey(s1, 0, 0);
		expect(s2).toBe(s1);
	});
});

describe('moveKey / updateKey', () => {
	it('moves, clamps and re-sorts', () => {
		const r = moveKey(base(), 0, 0, 20 * H);
		expect(r.schedule.timelines[0].keys.map((k) => k.t)).toEqual([12 * H, 20 * H]);
		expect(r.index).toBe(1);
		expect(moveKey(base(), 0, 1, 999999).schedule.timelines[0].keys[1].t).toBe(86399);
		expect(moveKey(base(), 0, 1, -5).schedule.timelines[0].keys.map((k) => k.t)).toEqual([0, 60]); // nudged off t=0
	});
	it('patches color / intensity / ease and rounds to 4 decimals', () => {
		const r = updateKey(base(), 0, 1, { c: { r: 0.123456, g: 2, b: 0, w: 0 }, i: 0.33333, ease: 'step' });
		const k = r.schedule.timelines[0].keys[1];
		expect(k.c.r).toBe(0.1235);
		expect(k.c.g).toBe(1);
		expect(k.i).toBe(0.3333);
		expect(k.ease).toBe('step');
	});
	it('time patches re-sort', () => {
		const r = updateKey(base(), 0, 1, { t: 0 });
		expect(r.index).toBe(1);
		expect(r.schedule.timelines[0].keys[1].t).toBe(60);
	});
});

describe('copy / paste / setColorAt', () => {
	it('copies and pastes a key', () => {
		const k = copyKey(base(), 0, 1)!;
		const r = pasteKey(base(), 0, 18 * H, { ...k, ease: 'step' });
		expect(r.schedule.timelines[0].keys[r.index]).toMatchObject({ t: 18 * H, i: 1, ease: 'step' });
	});
	it('sets a color on several strips at once', () => {
		const s = setColorAt(base(), [0, 1], 12 * H, { r: 0, g: 0, b: 1, w: 0 }, 0.7);
		expect(s.timelines[0].keys.length).toBe(2);
		expect(s.timelines[0].keys[1].c.b).toBe(1);
		expect(s.timelines.find((t) => t.strip === 1)!.keys[0].i).toBe(0.7);
	});
});

describe('effect windows', () => {
	it('adds, updates and removes', () => {
		const r = addWindow(base(), 10 * H, 14 * H);
		expect(r.index).toBe(0);
		const s = updateWindow(r.schedule, 0, { effect: { type: 'storm', level: 0.9 }, strips: [2, 0] });
		expect(s.effects[0].effect.type).toBe('storm');
		expect(s.effects[0].effect.innerPeriodS).toBe(4);
		expect(s.effects[0].strips).toEqual([0, 2]);
		expect(removeWindow(s, 0).effects).toEqual([]);
	});
	it('moves with midnight wrap', () => {
		const s = addWindow(base(), 22 * H, 23 * H).schedule;
		const m = moveWindow(s, 0, 2 * H);
		expect(m.effects[0].from).toBe(0);
		expect(m.effects[0].to).toBe(1 * H);
		const back = moveWindow(m, 0, -3 * H);
		expect(back.effects[0].from).toBe(21 * H);
	});
	it('resizes without collapsing to all-day', () => {
		const s = addWindow(base(), 10 * H, 14 * H).schedule;
		expect(resizeWindow(s, 0, 'to', 16 * H).effects[0].to).toBe(16 * H);
		expect(resizeWindow(s, 0, 'from', 14 * H).effects[0].from).toBe(14 * H - 60);
	});
	it('splits wrapping windows into segments', () => {
		const s = addWindow(base(), 21 * H, 6 * H).schedule;
		expect(windowSegments(s.effects[0])).toEqual([
			[21 * H, 86400],
			[0, 6 * H],
		]);
		expect(windowSegments({ ...s.effects[0], to: 21 * H })).toEqual([[0, 86400]]);
	});
});

describe('ensureTimelines', () => {
	it('adds missing enabled strips and drops unknown ones', () => {
		const cfg = defaultConfig();
		const s: Schedule = { ...base(), timelines: [...base().timelines, { strip: 9, keys: base().timelines[0].keys }], effects: [{ from: 0, to: 0, fadeS: 0, strips: [1, 9], effect: base().effects[0]?.effect ?? addWindow(base(), 0, 1).schedule.effects[0].effect }] };
		const out = ensureTimelines(s, cfg);
		expect(out.timelines.map((t) => t.strip)).toEqual([0, 1, 2, 3]);
		expect(out.timelines[0]).toBe(s.timelines[0]);
		expect(out.effects[0].strips).toEqual([1]);
	});
	it('returns the same object when nothing changes', () => {
		const cfg = { ...defaultConfig(), strips: defaultConfig().strips.slice(0, 1) };
		const s = base();
		expect(ensureTimelines(s, cfg)).toBe(s);
	});
});
