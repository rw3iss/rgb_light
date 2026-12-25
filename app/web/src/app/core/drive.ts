import {
	DRIVE_ABS_MAX_V,
	DRIVE_DEFAULTS,
	DRIVE_NOMINAL_V,
	DRIVE_SAFE_MAX_V,
	type DeviceConfig,
	type DeviceState,
	type DriveConfig,
	type DriveFault,
	type DrivePower,
	type ModuleInfo,
} from './shared';

/** The tank's drive config; a missing `config.drive` (older firmware) means DRIVE_DEFAULTS. */
export function driveConfig(cfg: DeviceConfig | null | undefined): DriveConfig {
	return { ...DRIVE_DEFAULTS, ...(cfg?.drive ?? {}) };
}

export type DriveErrors = Partial<Record<keyof DriveConfig, string>>;

const tenth = (v: number) => Math.abs(v * 10 - Math.round(v * 10)) < 1e-6;

/** Field errors (empty object = valid). Ranges as the firmware: maxV 12..13.5, setV 12..maxV, iLimitA 1..8, 0.1 steps. */
export function validateDrive(d: DriveConfig): DriveErrors {
	const e: DriveErrors = {};
	if (!Number.isFinite(d.maxV) || d.maxV < DRIVE_NOMINAL_V || d.maxV > DRIVE_ABS_MAX_V || !tenth(d.maxV)) e.maxV = `${DRIVE_NOMINAL_V.toFixed(1)} to ${DRIVE_ABS_MAX_V.toFixed(1)} V, 0.1 V steps.`;
	if (d.mode === 'manual' && (!Number.isFinite(d.setV) || d.setV < DRIVE_NOMINAL_V || d.setV > d.maxV + 1e-9 || !tenth(d.setV)))
		e.setV = `${DRIVE_NOMINAL_V.toFixed(1)} to ${(Number.isFinite(d.maxV) ? d.maxV : DRIVE_SAFE_MAX_V).toFixed(1)} V, 0.1 V steps.`;
	if (!Number.isFinite(d.iLimitA) || d.iLimitA < 1 || d.iLimitA > 8 || !tenth(d.iLimitA)) e.iLimitA = '1 to 8 A, 0.1 A steps.';
	return e;
}

/** Expert range: a setpoint or limit above 13.0 V. */
export const isExpert = (d: DriveConfig): boolean => d.maxV > DRIVE_SAFE_MAX_V + 1e-9;

/** Present modules with their driver kind ('fixed' when the firmware does not say). */
export function drivers(modules: ModuleInfo[] | null | undefined): (ModuleInfo & { kind: 'fixed' | 'regulated' })[] {
	return (modules ?? []).filter((m) => m.present).map((m) => ({ ...m, kind: m.kind ?? 'fixed' }));
}

export const anyRegulated = (modules: ModuleInfo[] | null | undefined): boolean => drivers(modules).some((m) => m.kind === 'regulated');

/**
 * Measured strip-rail voltage per module index for the load estimate (null = fixed supply / unknown).
 * Empty array when no module reports one.
 */
export function measuredModuleV(state: DeviceState | null | undefined): (number | null)[] {
	const mods = state?.modules ?? [];
	if (!mods.some((m) => m.power?.vout != null && m.power.vout > 0)) return [];
	return mods.map((m) => (m.present && m.power?.vout != null && m.power.vout > 0 ? m.power.vout : null));
}

const FAULTS: Record<DriveFault, string> = {
	uv: 'Input voltage too low (below 9 V): strip power off',
	scp: 'Short circuit on the strip output',
	ocp: 'Over-current on the strip output',
	ovp: 'Over-voltage on the strip output',
	i2c: 'Regulator does not answer',
};

export function faultText(f: DriveFault | null | undefined): string {
	return f ? FAULTS[f] : '';
}

/** One-line status of a regulated driver. */
export function powerStatusText(p: DrivePower | null | undefined): string {
	if (!p) return 'No data';
	switch (p.status) {
		case 'fault':
			return faultText(p.fault) || 'Fault';
		case 'off':
			return 'Strip power off';
		case 'ramp':
			return `Moving to ${p.setV.toFixed(1)} V (now ${p.actV.toFixed(1)} V)`;
		default:
			return `At ${p.setV.toFixed(1)} V`;
	}
}

/** "12.0 V input adapter" style guess from the measured input voltage. */
export function adapterText(vin: number | null | undefined): string {
	if (vin == null) return '';
	if (vin < 9) return 'too low';
	if (vin < 13.5) return '12 V adapter';
	if (vin < 17) return '15 V adapter';
	return 'high input';
}

export const fmt = (v: number | null | undefined, digits: number, unit: string): string => (v == null || !Number.isFinite(v) ? '–' : `${v.toFixed(digits)} ${unit}`);
export const fmtPct = (v: number | null | undefined): string => (v == null || !Number.isFinite(v) ? '–' : `${Math.round(v * 100)} %`);
