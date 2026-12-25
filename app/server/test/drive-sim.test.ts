import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DRIVE_DEFAULTS, type DeviceState, type DriveConfig } from '@aqualight/shared';
import { SimDrive, driveTarget } from '../src/sim/drive-sim';
import { SimDevice, profileFor } from '../src/sim';
import { validateDrive } from '../src/sim/validate';
import { req, sleep, tempDir } from './helpers';

const manual = (setV: number, maxV = 13): DriveConfig => ({ ...DRIVE_DEFAULTS, mode: 'manual', setV, maxV });

describe('SimDrive (rev F power stage model)', () => {
	it('target: auto 12 V, manual clamped to 12..maxV..13.5', () => {
		expect(driveTarget(DRIVE_DEFAULTS)).toBe(12);
		expect(driveTarget(manual(12.6))).toBe(12.6);
		expect(driveTarget(manual(13.4))).toBe(13);
		expect(driveTarget(manual(14, 14))).toBe(13.5);
		expect(driveTarget(manual(10))).toBe(12);
	});

	it('enables at 12 V and ramps 0.1 V per 100 ms', () => {
		const d = new SimDrive();
		d.step(manual(12.5), 15, 0);
		expect(d.enabled).toBe(true);
		expect(d.actV).toBe(12);
		expect(d.status).toBe('ramp');
		d.step(manual(12.5), 15, 250);
		expect(d.actV).toBeCloseTo(12.2, 6);
		d.step(manual(12.5), 15, 1000);
		expect(d.actV).toBeCloseTo(12.5, 6);
		expect(d.status).toBe('ok');
	});

	it('under-voltage: off below 9 V, back on at >= 9.5 V', () => {
		const d = new SimDrive();
		d.step(DRIVE_DEFAULTS, 15, 100);
		expect(d.step(DRIVE_DEFAULTS, 8.5, 100)).toBe('uv');
		expect(d.enabled).toBe(false);
		expect(d.telemetry(DRIVE_DEFAULTS, 8.5, 3).iout).toBe(0);
		expect(d.step(DRIVE_DEFAULTS, 9.2, 100)).toBeUndefined();
		expect(d.status).toBe('fault');
		expect(d.step(DRIVE_DEFAULTS, 12, 100)).toBe('none');
		expect(d.enabled).toBe(true);
	});

	it('telemetry: ~95 % efficiency, input current from the adapter voltage, rail sags at the limit', () => {
		const d = new SimDrive();
		d.step(DRIVE_DEFAULTS, 15, 100);
		const t = d.telemetry(DRIVE_DEFAULTS, 15, 3);
		expect(t.vout).toBe(12);
		expect(t.pout).toBeCloseTo(36, 2);
		expect(t.eff!).toBeGreaterThan(0.93);
		expect(t.eff!).toBeLessThan(0.96);
		expect(t.iin!).toBeCloseTo(t.pin! / 15, 2);
		const t12 = d.telemetry(DRIVE_DEFAULTS, 12, 3);
		expect(t12.iin!).toBeGreaterThan(t.iin!);
		const lim = d.telemetry({ ...DRIVE_DEFAULTS, iLimitA: 2 }, 15, 4);
		expect(lim.iout).toBe(2);
		expect(lim.vout!).toBeLessThan(12);
	});

	it('validateDrive clamps like the firmware', () => {
		expect(validateDrive({ maxV: 20, setV: 99, iLimitA: 0 })).toMatchObject({ maxV: 13.5, setV: 13.5, iLimitA: 1 });
		expect(validateDrive({ maxV: 12.84, setV: 13.2 })).toMatchObject({ maxV: 12.8, setV: 12.8 });
		expect(() => validateDrive({ mode: 'turbo' })).toThrow(/drive.mode/);
		expect(() => validateDrive({ colorComp: 1 })).toThrow(/colorComp/);
	});
});

describe('simulated rev F tank', () => {
	let dir: string;
	let cleanup: () => Promise<void>;
	let sim: SimDevice;
	let fixed: SimDevice;

	beforeAll(async () => {
		({ dir, cleanup } = await tempDir());
		sim = new SimDevice({ index: 0, profile: profileFor(0), port: 0, dataDir: dir });
		fixed = new SimDevice({ index: 1, profile: profileFor(1), port: 0, dataDir: dir });
		await sim.start();
		await fixed.start();
		await req(sim.url, '/api/state', { method: 'POST', body: { power: true, mode: 'static', static: [0, 1, 2, 3, 4].map((strip) => ({ strip, c: { r: 1, g: 1, b: 1, w: 1, ww: 1 }, i: 0.5 })) } });
		await sleep(1000); // static fade done
	});
	afterAll(async () => {
		await sim.stop();
		await fixed.stop();
		await cleanup();
	});

	it('reports kind and power telemetry; rev E reports kind fixed without power', async () => {
		const s = (await req(sim.url, '/api/state')).json as DeviceState;
		expect(s.modules[0].kind).toBe('regulated');
		const p = s.modules[0].power!;
		expect(p.vin!).toBeGreaterThan(14.5);
		expect(p.vout).toBe(12);
		expect(p.iout!).toBeGreaterThan(0);
		expect(p.eff!).toBeGreaterThan(0.9);
		expect(p).toMatchObject({ setV: 12, actV: 12, status: 'ok', fault: null });
		expect(s.modules[2].kind).toBeUndefined();
		const f = (await req(fixed.url, '/api/state')).json as DeviceState;
		expect(f.modules[0].kind).toBe('fixed');
		expect(f.modules[0].power).toBeUndefined();
		const cfg = (await req(sim.url, '/api/config')).json;
		expect(cfg.drive).toEqual(DRIVE_DEFAULTS);
	});

	it('manual drive voltage ramps up; color balance trims G / B duty', async () => {
		const before = ((await req(sim.url, '/api/state')).json as DeviceState).strips[1].duty;
		const put = await req(sim.url, '/api/config', { method: 'PUT', body: { ...(await req(sim.url, '/api/config')).json, drive: { mode: 'manual', setV: 13 } } });
		expect(put.status).toBe(200);
		expect(put.json.drive).toMatchObject({ mode: 'manual', setV: 13, maxV: 13, colorComp: true });
		await sleep(1500);
		const s = (await req(sim.url, '/api/state')).json as DeviceState;
		expect(s.modules[0].power!.actV).toBe(13);
		expect(s.modules[0].power!.vout).toBe(13);
		const after = s.strips[1].duty; // RGB strip: red unchanged, G / B lower
		expect(before[0]).toBeGreaterThan(0);
		expect(after[0]).toBeCloseTo(before[0], 3);
		expect(after[1]).toBeCloseTo(before[1] * ((7 / 6) / (4 / 3)), 3);
	});

	it('POST /api/sim/vin: 12 V adapter keeps the rail; 8 V = under-voltage fault, outputs off', async () => {
		expect((await req(sim.url, '/api/sim/vin', { method: 'POST', body: { vin: 12 } })).json).toEqual({ ok: true, vin: 12 });
		await sleep(200);
		let s = (await req(sim.url, '/api/state')).json as DeviceState;
		expect(s.modules[0].power!.vin!).toBeLessThan(12.01);
		expect(s.modules[0].power!.status).toBe('ok');
		await req(sim.url, '/api/sim/vin', { method: 'POST', body: { vin: 8 } });
		await sleep(200);
		s = (await req(sim.url, '/api/state')).json as DeviceState;
		expect(s.modules[0].power).toMatchObject({ status: 'fault', fault: 'uv', iout: 0 });
		expect(s.strips[0].duty.every((d) => d === 0)).toBe(true);
		expect((await req(sim.url, '/api/sim/vin', { method: 'POST', body: { vin: 'x' } })).status).toBe(400);
		await req(sim.url, '/api/sim/vin', { method: 'POST', body: { vin: 15 } });
	});
});
