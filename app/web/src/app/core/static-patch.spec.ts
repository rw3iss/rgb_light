import { type DeviceState, defaultConfig } from './shared';
import { Throttler, currentStatic, staticChangePatch, staticModePatch } from './static-patch';

function state(p: Partial<DeviceState> = {}): DeviceState {
	return {
		power: true,
		mode: 'schedule',
		master: 1,
		effectsEnabled: true,
		effectsLevel: 1,
		static: [],
		staticEffect: { type: 'none', level: 0, hueVar: 0, speed: 1, outerPeriodS: 60, innerPeriodS: 4, outerDepth: 0.5, innerDepth: 0.5, seed: 1 },
		preview: null,
		time: { epoch: 0, tz: 'UTC0', tod: 0, valid: true, source: 'api' },
		strips: [0, 1, 2, 3].map((id) => ({ id, current: { r: 0, g: 0, b: 0.5, w: 0, ww: 0 }, target: { r: 0, g: 0, b: 0.5, w: 0, ww: 0 }, duty: [] })),
		modules: [],
		powerW: 1,
		limitScale: 1,
		scheduleName: 'x',
		sceneIndex: -1,
		lastChange: 'boot',
		rssi: null,
		uptimeS: 0,
		...p,
	};
}
const strips = defaultConfig().strips;

describe('static patches', () => {
	it('derives the shown static color from the schedule target', () => {
		expect(currentStatic(state(), strips[1])).toEqual({ strip: 1, c: { r: 0, g: 0, b: 1, w: 0, ww: 0 }, i: 0.5 });
	});
	it('shows strips without an entry as off in static mode', () => {
		expect(currentStatic(state({ mode: 'static' }), strips[0]).i).toBe(0);
	});
	it('sends every strip when the tank is not fully static yet (others keep their look)', () => {
		const p = staticChangePatch(state(), strips, { strip: 2, c: { r: 1, g: 0, b: 0, w: 0, ww: 0 }, i: 0.8 });
		expect(p.static?.length).toBe(4);
		expect(p.static?.find((x) => x.strip === 2)).toEqual({ strip: 2, c: { r: 1, g: 0, b: 0, w: 0, ww: 0 }, i: 0.8 });
		expect(p.static?.find((x) => x.strip === 1)?.i).toBe(0.5);
	});
	it('sends only the changed strip when already fully static', () => {
		const st = state({ mode: 'static', static: strips.map((s) => ({ strip: s.id, c: { r: 1, g: 1, b: 1, w: 0, ww: 0 }, i: 1 })) });
		expect(staticChangePatch(st, strips, { strip: 0, c: { r: 0, g: 0, b: 0, w: 1, ww: 0 }, i: 0.3 }).static?.length).toBe(1);
	});
	it('seeds static colors when switching to static mode', () => {
		expect(staticModePatch(state(), strips).static?.length).toBe(4);
		const full = state({ static: strips.map((s) => ({ strip: s.id, c: { r: 1, g: 1, b: 1, w: 0, ww: 0 }, i: 1 })) });
		expect(staticModePatch(full, strips)).toEqual({ mode: 'static' });
	});
});

describe('Throttler', () => {
	it('runs the first call at once and collapses the rest into one trailing call', () => {
		vi.useFakeTimers();
		const t = new Throttler(100);
		const calls: number[] = [];
		for (let i = 0; i < 5; i++) t.run('k', () => calls.push(i));
		expect(calls).toEqual([0]);
		vi.advanceTimersByTime(100);
		expect(calls).toEqual([0, 4]);
		vi.advanceTimersByTime(100);
		expect(calls).toEqual([0, 4]);
		vi.useRealTimers();
	});
});
