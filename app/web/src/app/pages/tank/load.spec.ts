import { defaultConfig, makeStrip } from '../../core/shared';
import { channelLabel, loadReport } from './load';

describe('loadReport', () => {
	it('sums per-channel current at maxDuty', () => {
		const cfg = defaultConfig();
		cfg.strips = [makeStrip(0, 'A', 'rgb', 0, 48, 1)];
		const r = loadReport(cfg);
		// 48 LEDs -> 16 groups x 20 mA = 0.32 A per channel
		expect(r.strips[0].channelA).toEqual([0.32, 0.32, 0.32]);
		expect(r.totalA).toBeCloseTo(0.96);
		expect(r.totalW).toBeCloseTo(11.52);
		expect(r.overFuse).toBe(false);
	});
	it('flags channels over 2 A and boards over the 10 A fuse', () => {
		const cfg = defaultConfig();
		cfg.strips = [makeStrip(0, 'Long', 'rgbw', 0, 48, 2), makeStrip(1, 'B', 'rgbw', 4, 48, 2)];
		cfg.strips[0].fullCurrentA = [2.5, 2.5, 2.5, 2.5];
		const r = loadReport(cfg);
		expect(r.strips[0].overChannels).toEqual([0, 1, 2, 3]);
		expect(r.overFuse).toBe(true);
	});
	it('ignores disabled strips and detects channel conflicts', () => {
		const cfg = defaultConfig();
		cfg.strips = [makeStrip(0, 'A', 'rgb', 0), { ...makeStrip(1, 'B', 'rgb', 0), enabled: false }];
		const r = loadReport(cfg);
		expect(r.strips[1].totalA).toBe(0);
		expect(r.conflicts).toEqual([0, 1, 2]);
	});
	it('labels channels by module, connector and pin', () => {
		expect(channelLabel(0)).toBe('M1·AR');
		expect(channelLabel(7)).toBe('M1·BW');
		expect(channelLabel(19)).toBe('M2·AW');
	});
});
