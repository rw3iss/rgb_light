import { channelVf, driveGain, type DeviceConfig, type StripConfig } from '../../core/shared';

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

/**
 * Worst-case load (every channel at maxDuty) per strip and for the board.
 * `moduleV` (rev F drivers): measured strip-rail voltage per module; the channel current then follows the
 * LED model (driveGain) and the watts use that voltage. Null / missing = fixed supply (cfg.supplyV).
 */
export function loadReport(cfg: DeviceConfig, moduleV: (number | null)[] = []): LoadReport {
	let totalW = 0;
	const strips: StripLoad[] = cfg.strips.map((s: StripConfig) => {
		let watts = 0;
		const channelA = s.fullCurrentA.map((a, k) => {
			if (!s.enabled) return 0;
			const ch = s.channels[k];
			const v = ch !== undefined && ch >= 0 ? (moduleV[Math.floor(ch / 16)] ?? null) : null;
			const amps = a * s.maxDuty * (v === null ? 1 : driveGain(v, channelVf(s.type, k)));
			watts += amps * (v ?? cfg.supplyV);
			return amps;
		});
		const totalA = channelA.reduce((x, y) => x + y, 0);
		totalW += watts;
		return {
			id: s.id,
			channelA,
			totalA,
			watts,
			overChannels: channelA.map((a, k) => (a > CHANNEL_LIMIT_A ? s.channels[k] : -1)).filter((c) => c >= 0),
		};
	});
	const totalA = strips.reduce((x, s) => x + s.totalA, 0);
	const seen = new Map<number, number>();
	for (const s of cfg.strips) for (const c of s.channels) seen.set(c, (seen.get(c) ?? 0) + 1);
	return {
		strips,
		totalA,
		totalW,
		overFuse: totalA > BOARD_FUSE_A,
		overBudget: cfg.powerBudgetW > 0 && totalW > cfg.powerBudgetW,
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
