/**
 * Simulated driver rev F power stage: TPS55289 buck-boost (strip rail) + INA226 in / out.
 * Mirrors the firmware drive control (firmware/src/core/drive.cpp): enable at 12.0 V, ramp 0.1 V per
 * 100 ms to the config target, input under-voltage < 9 V (recover >= 9.5 V), outputs off on a fault.
 * The current limit is modeled as a sagging rail (constant-current), not as a fault.
 */
import { DRIVE_MIN_VIN, DRIVE_NOMINAL_V, driveTarget, type DriveConfig, type DriveFault, type DrivePower, type DriveStatus } from '@aqualight/shared';

export { driveTarget };

export const SIM_VIN_DEFAULT = 15;
export const RAMP_STEP_V = 0.1;
export const RAMP_STEP_MS = 100;
export const UV_RECOVER_V = 9.5;
/** Regulator efficiency at load and its fixed losses (W). */
const EFF = 0.955;
const QUIESCENT_W = 0.35;
/** Adapter cable + input filter resistance (ohm): the measured input sags a little under load. */
const INPUT_R = 0.02;
/** Model forward drop for the current-limit sag (W/G/B groups dominate the load). */
const SAG_VF = 9;

const r = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d;

export class SimDrive {
	enabled = false;
	actV = DRIVE_NOMINAL_V;
	status: DriveStatus = 'off';
	fault: DriveFault | null = null;
	/** Rail voltage measured at the last telemetry() call (sags at the current limit). */
	vout = DRIVE_NOMINAL_V;
	private acc = 0;
	private last: DrivePower | null = null;

	/**
	 * Advance the control loop by dtMs with input voltage vin. Returns the new fault when one starts or
	 * ends ('none' = cleared), else undefined.
	 */
	step(cfg: DriveConfig, vin: number, dtMs: number): DriveFault | 'none' | undefined {
		if (vin < DRIVE_MIN_VIN && this.status !== 'fault') {
			this.status = 'fault';
			this.fault = 'uv';
			this.enabled = false;
			this.actV = DRIVE_NOMINAL_V;
			return 'uv';
		}
		let changed: DriveFault | 'none' | undefined;
		if (this.status === 'fault') {
			if (vin < UV_RECOVER_V) return undefined;
			this.status = 'off';
			this.fault = null;
			changed = 'none';
		}
		if (!this.enabled) {
			this.enabled = true;
			this.actV = DRIVE_NOMINAL_V;
			this.acc = 0;
		}
		const target = driveTarget(cfg);
		this.acc += dtMs;
		while (this.acc >= RAMP_STEP_MS && Math.abs(target - this.actV) > 1e-6) {
			this.acc -= RAMP_STEP_MS;
			const d = Math.max(-RAMP_STEP_V, Math.min(RAMP_STEP_V, target - this.actV));
			this.actV = Math.abs(target - this.actV - d) < 1e-6 ? target : r(this.actV + d, 3);
		}
		if (Math.abs(target - this.actV) <= 1e-6) this.acc = 0;
		this.status = Math.abs(target - this.actV) > 1e-6 ? 'ramp' : 'ok';
		return changed;
	}

	/**
	 * Measurements for a strip load of `demandA` amps at the commanded voltage.
	 * Returns the telemetry and the rail voltage the strips really see.
	 */
	telemetry(cfg: DriveConfig, vin: number, demandA: number): DrivePower {
		const setV = driveTarget(cfg);
		if (!this.enabled) {
			this.vout = this.actV;
			const pin = QUIESCENT_W * 0.3;
			return (this.last = { vin: r(vin, 2), iin: r(pin / vin, 3), vout: 0, iout: 0, pin: r(pin, 2), pout: 0, eff: null, setV, actV: r(this.actV, 2), status: this.status, fault: this.fault });
		}
		let vout = this.actV;
		let iout = demandA;
		if (demandA > cfg.iLimitA && demandA > 0) {
			iout = cfg.iLimitA;
			vout = SAG_VF + (this.actV - SAG_VF) * (cfg.iLimitA / demandA);
		}
		this.vout = vout;
		const pout = vout * iout;
		const pin = pout / EFF + QUIESCENT_W;
		const iin = pin / vin;
		const vinMeas = vin - iin * INPUT_R;
		return (this.last = {
			vin: r(vinMeas, 2),
			iin: r(iin, 3),
			vout: r(vout, 2),
			iout: r(iout, 3),
			pin: r(pin, 2),
			pout: r(pout, 2),
			eff: pin >= 1 ? r(Math.min(1, pout / pin), 3) : null,
			setV,
			actV: r(this.actV, 2),
			status: this.status,
			fault: this.fault,
		});
	}

	/** Last telemetry (before the first frame: idle values). */
	power(cfg: DriveConfig, vin: number): DrivePower {
		return this.last ?? this.telemetry(cfg, vin, 0);
	}
}
