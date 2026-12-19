import { defaultSchedule } from '../../core/shared';
import { diffSchedules } from './diff';

describe('diffSchedules', () => {
	it('reports no change for identical schedules', () => {
		const s = defaultSchedule();
		expect(diffSchedules(s, structuredClone(s)).changed).toBe(false);
	});
	it('counts added, removed and changed keys per strip', () => {
		const a = defaultSchedule();
		const b = structuredClone(a);
		const keys = b.timelines[1].keys;
		keys[1] = { ...keys[1], i: 0.1 };
		keys.splice(2, 1);
		keys.push({ t: 86000, c: { r: 0, g: 0, b: 0, w: 0, ww: 0 }, i: 0 });
		const d = diffSchedules(a, b);
		expect(d.changed).toBe(true);
		expect(d.strips).toEqual([{ strip: 1, added: 1, removed: 1, changed: 1 }]);
	});
	it('detects effect and name changes', () => {
		const a = defaultSchedule();
		const b = { ...structuredClone(a), name: 'x', effects: [] };
		const d = diffSchedules(a, b);
		expect(d.effectsChanged).toBe(true);
		expect(d.renamed).toBe(true);
		expect(d.effectsAfter).toBe(0);
	});
	it('treats everything as new without a base', () => {
		expect(diffSchedules(null, defaultSchedule()).changed).toBe(true);
	});
});
