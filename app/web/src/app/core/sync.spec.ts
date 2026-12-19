import { mergeCollections, normalizeRemote } from './sync';
import type { Stored } from './models';

const rec = (key: string, updatedAt: number, value: string, deleted?: boolean): Stored<string> => ({ key, updatedAt, value, ...(deleted ? { deleted } : {}) });

describe('mergeCollections (last-write-wins)', () => {
	it('sends local-only records to the server and remote-only records to the local store', () => {
		const m = mergeCollections([rec('a', 1, 'A')], [rec('b', 1, 'B')]);
		expect(m.toRemote.map((r) => r.key)).toEqual(['a']);
		expect(m.toLocal.map((r) => r.key)).toEqual(['b']);
		expect(m.merged.map((r) => r.key)).toEqual(['a', 'b']);
	});

	it('keeps the newer copy on conflict', () => {
		const m = mergeCollections([rec('a', 5, 'local'), rec('b', 1, 'old')], [rec('a', 3, 'remote'), rec('b', 9, 'new')]);
		expect(m.merged.find((r) => r.key === 'a')!.value).toBe('local');
		expect(m.merged.find((r) => r.key === 'b')!.value).toBe('new');
		expect(m.toRemote.map((r) => r.key)).toEqual(['a']);
		expect(m.toLocal.map((r) => r.key)).toEqual(['b']);
	});

	it('does nothing on equal timestamps', () => {
		const m = mergeCollections([rec('a', 5, 'x')], [rec('a', 5, 'y')]);
		expect(m.toLocal).toEqual([]);
		expect(m.toRemote).toEqual([]);
		expect(m.merged[0].value).toBe('x');
	});

	it('propagates newer tombstones', () => {
		const m = mergeCollections([rec('a', 10, 'x', true)], [rec('a', 4, 'x')]);
		expect(m.toRemote[0].deleted).toBe(true);
		const m2 = mergeCollections([rec('a', 4, 'x')], [rec('a', 10, 'x', true)]);
		expect(m2.toLocal[0].deleted).toBe(true);
	});
});

describe('normalizeRemote', () => {
	it('accepts arrays of Stored records', () => {
		expect(normalizeRemote<string>([rec('a', 1, 'A')])).toEqual([rec('a', 1, 'A')]);
	});
	it('accepts key -> Stored maps and key -> raw value maps', () => {
		expect(normalizeRemote<string>({ a: rec('a', 2, 'A') })[0].updatedAt).toBe(2);
		const raw = normalizeRemote<{ x: number; updatedAt: number }>({ k: { x: 1, updatedAt: 7 } });
		expect(raw[0]).toEqual({ key: 'k', updatedAt: 7, value: { x: 1, updatedAt: 7 } });
	});
	it('accepts {key, value: Stored} wrappers', () => {
		expect(normalizeRemote<string>([{ key: 'a', value: rec('a', 3, 'A') }])[0].value).toBe('A');
	});
	it('ignores junk', () => {
		expect(normalizeRemote(null)).toEqual([]);
		expect(normalizeRemote([1, 'x'])).toEqual([]);
	});
});
