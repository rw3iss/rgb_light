import type { DeviceConfig, StripConfig } from '../../core/shared';

export const CHANNEL_LIMIT_A = 2;
export const BOARD_FUSE_A = 10;

export interface StripLoad {
	id: number;
	/** Max current per channel at maxDuty (A). */
	channelA: number[];
	totalA: number;
	watts: number;
	overChannels: number[];
}

export interface LoadReport {
	strips: StripLoad[];
	totalA: number;
	totalW: number;
	overFuse: boolean;
	overBudget: boolean;
	/** Channels used by more than one strip. */
	conflicts: number[];
}

/** Worst-case load (every channel at maxDuty) per strip and for the board. */
export function loadReport(cfg: DeviceConfig): LoadReport {
	const strips: StripLoad[] = cfg.strips.map((s: StripConfig) => {
		const channelA = s.enabled ? s.fullCurrentA.map((a) => a * s.maxDuty) : s.fullCurrentA.map(() => 0);
		const totalA = channelA.reduce((x, y) => x + y, 0);
		return {
			id: s.id,
			channelA,
			totalA,
			watts: totalA * cfg.supplyV,
			overChannels: channelA.map((a, k) => (a > CHANNEL_LIMIT_A ? s.channels[k] : -1)).filter((c) => c >= 0),
		};
	});
	const totalA = strips.reduce((x, s) => x + s.totalA, 0);
	const seen = new Map<number, number>();
	for (const s of cfg.strips) for (const c of s.channels) seen.set(c, (seen.get(c) ?? 0) + 1);
	return {
		strips,
		totalA,
		totalW: totalA * cfg.supplyV,
		overFuse: totalA > BOARD_FUSE_A,
		overBudget: cfg.powerBudgetW > 0 && totalA * cfg.supplyV > cfg.powerBudgetW,
		conflicts: [...seen].filter(([, n]) => n > 1).map(([c]) => c),
	};
}

/** "A0".."D3" style label: module letter = connector group, plus R/G/B/W pin. */
export function channelLabel(ch: number): string {
	const mod = Math.floor(ch / 16);
	const out = ch % 16;
	const conn = 'ABCD'[Math.floor(out / 4)];
	const pin = 'RGBW'[out % 4];
	return `M${mod + 1}·${conn}${pin}`;
}
