import { type DeviceConfig, PANEL_LED_DEFAULTS, type PanelLedConfig } from './shared';

/** Pure helpers for the front-panel indicator LED setting (docs/PROTOCOL.md "Panel LEDs"). */

/** The tank's panel LED config; a missing `config.panelLeds` (older firmware) means PANEL_LED_DEFAULTS. */
export function panelLedsConfig(cfg: DeviceConfig | null | undefined): PanelLedConfig {
	return { ...PANEL_LED_DEFAULTS, ...(cfg?.panelLeds ?? {}) };
}

export type PanelLedErrors = Partial<Record<keyof PanelLedConfig, string>>;

const intIn = (v: number, lo: number, hi: number): boolean => Number.isInteger(v) && v >= lo && v <= hi;

/** Field errors (empty object = valid). Only the fields the mode uses are checked. Ranges from protocol.ts PanelLedConfig. */
export function validatePanelLeds(p: PanelLedConfig): PanelLedErrors {
	const e: PanelLedErrors = {};
	if (p.mode === 'idle' && !intIn(p.idleS, 2, 60)) e.idleS = 'Use 2 to 60 seconds.';
	if (p.mode === 'night') {
		if (!intIn(p.nightPct, 1, 100)) e.nightPct = 'Use 1 to 100 %.';
		if (!intIn(p.nightFrom, 0, 23)) e.nightFrom = 'Use an hour from 0 to 23.';
		if (!intIn(p.nightTo, 0, 23)) e.nightTo = 'Use an hour from 0 to 23.';
	}
	return e;
}

export function panelLedsValid(p: PanelLedConfig): boolean {
	return Object.keys(validatePanelLeds(p)).length === 0;
}

/** "18:00" for an hour 0..23. */
export function fmtHour(h: number): string {
	return `${String(h).padStart(2, '0')}:00`;
}

/** Short summary of the dim window, e.g. "18:00 → 06:00 (12 h)"; from == to = all day. */
export function nightWindowText(from: number, to: number): string {
	if (from === to) return 'all day';
	const hours = (to - from + 24) % 24;
	return `${fmtHour(from)} → ${fmtHour(to)} (${hours} h)`;
}
