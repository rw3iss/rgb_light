import { defaultConfig, makeStrip } from './shared';
import { applyOrder, byPosition, connectorLabel, connectorOf, moveInOrder } from './strip-order';

describe('strip order', () => {
	it('sorts by position, falling back to id', () => {
		const cfg = defaultConfig();
		cfg.strips[0] = { ...cfg.strips[0], position: 5 };
		const { position: _p, ...noPos } = cfg.strips[1];
		cfg.strips[1] = noPos;
		expect(byPosition(cfg.strips).map((s) => s.id)).toEqual([1, 2, 3, 0]);
	});
	it('rewrites positions from an id order', () => {
		const c = applyOrder(defaultConfig(), [3, 1]);
		expect(byPosition(c.strips).map((s) => s.id)).toEqual([3, 1, 0, 2]);
		expect(c.strips.map((s) => s.position)).toEqual([2, 1, 3, 0]);
	});
	it('moves a strip up or down and clamps at the ends', () => {
		const cfg = defaultConfig();
		expect(moveInOrder(cfg, 2, -1)).toEqual([0, 2, 1, 3]);
		expect(moveInOrder(cfg, 0, -1)).toEqual([0, 1, 2, 3]);
		expect(moveInOrder(cfg, 3, 1)).toEqual([0, 1, 2, 3]);
	});
	it('derives the connector from the first channel', () => {
		const cfg = defaultConfig();
		expect(cfg.strips.map(connectorOf)).toEqual(['A', 'B', 'C', 'D']);
		expect(connectorLabel(makeStrip(9, 'x', 'rgb', 20))).toBe('Conn B (M2)');
	});
});
