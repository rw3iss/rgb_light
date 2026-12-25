import { TestBed } from '@angular/core/testing';
import { DemoSimulator } from './demo-simulator.service';
import { adapterText, anyRegulated, driveConfig, drivers, faultText, fmt, fmtPct, isExpert, measuredModuleV, powerStatusText, validateDrive } from './drive';
import { DRIVE_DEFAULTS, defaultConfig, type DeviceState, type DrivePower, type ModuleInfo } from './shared';

const power = (p: Partial<DrivePower> = {}): DrivePower => ({ vin: 15, iin: 2, vout: 12, iout: 2.4, pin: 30, pout: 28.8, eff: 0.96, setV: 12, actV: 12, status: 'ok', fault: null, ...p });
const mod = (index: number, m: Partial<ModuleInfo> = {}): ModuleInfo => ({ index, addr: 0x40 + index, present: true, tempC: 30, ...m });

describe('drive config', () => {
	it('a missing config.drive means DRIVE_DEFAULTS', () => {
		expect(driveConfig(null)).toEqual(DRIVE_DEFAULTS);
		expect(driveConfig(defaultConfig())).toEqual(DRIVE_DEFAULTS);
		expect(DRIVE_DEFAULTS).toEqual({ mode: 'auto', setV: 12, maxV: 13, colorComp: true, iLimitA: 6 });
		expect(driveConfig({ ...defaultConfig(), drive: { ...DRIVE_DEFAULTS, mode: 'manual', setV: 12.5 } }).setV).toBe(12.5);
	});

	it('validates the ranges like the firmware', () => {
		expect(validateDrive(DRIVE_DEFAULTS)).toEqual({});
		const m = { ...DRIVE_DEFAULTS, mode: 'manual' as const };
		expect(validateDrive({ ...m, setV: 13 })).toEqual({});
		expect(validateDrive({ ...m, setV: 13.1 }).setV).toBeTruthy(); // above maxV 13
		expect(validateDrive({ ...m, setV: 13.5, maxV: 13.5 })).toEqual({});
		expect(validateDrive({ ...m, maxV: 13.6 }).maxV).toBeTruthy();
		expect(validateDrive({ ...m, setV: 11.9 }).setV).toBeTruthy();
		expect(validateDrive({ ...m, setV: 12.05 }).setV).toBeTruthy();
		expect(validateDrive({ ...DRIVE_DEFAULTS, setV: 99 })).toEqual({}); // auto ignores setV
		expect(validateDrive({ ...DRIVE_DEFAULTS, iLimitA: 9 }).iLimitA).toBeTruthy();
		expect(isExpert(DRIVE_DEFAULTS)).toBe(false);
		expect(isExpert({ ...DRIVE_DEFAULTS, maxV: 13.5 })).toBe(true);
	});
});

describe('drivers / telemetry helpers', () => {
	it('kind defaults to fixed; only present modules', () => {
		const list = drivers([mod(0), mod(1, { present: false }), mod(2, { kind: 'regulated', power: power() })]);
		expect(list.map((m) => [m.index, m.kind])).toEqual([[0, 'fixed'], [2, 'regulated']]);
		expect(anyRegulated([mod(0)])).toBe(false);
		expect(anyRegulated([mod(0, { kind: 'regulated' })])).toBe(true);
		expect(anyRegulated(null)).toBe(false);
	});

	it('measured module voltages for the load estimate', () => {
		const st = { modules: [mod(0, { kind: 'regulated', power: power({ vout: 12.6 }) }), mod(1)] } as DeviceState;
		expect(measuredModuleV(st)).toEqual([12.6, null]);
		expect(measuredModuleV({ modules: [mod(0)] } as DeviceState)).toEqual([]);
		expect(measuredModuleV(null)).toEqual([]);
	});

	it('status text', () => {
		expect(powerStatusText(power())).toBe('At 12.0 V');
		expect(powerStatusText(power({ status: 'ramp', setV: 13, actV: 12.4 }))).toContain('13.0');
		expect(powerStatusText(power({ status: 'fault', fault: 'uv' }))).toContain('below 9 V');
		expect(powerStatusText(null)).toBe('No data');
		expect(faultText(null)).toBe('');
		expect(adapterText(15.02)).toBe('15 V adapter');
		expect(adapterText(11.9)).toBe('12 V adapter');
		expect(adapterText(8)).toBe('too low');
		expect(fmt(12.345, 2, 'V')).toBe('12.35 V');
		expect(fmt(null, 2, 'V')).toBe('–');
		expect(fmtPct(0.953)).toBe('95 %');
	});
});

describe('strip power in the demo simulator', () => {
	let demo: DemoSimulator;
	beforeEach(() => {
		localStorage.clear();
		TestBed.configureTestingModule({});
		demo = TestBed.inject(DemoSimulator);
		demo.start();
	});
	afterEach(() => demo.stop());

	it('demo reef is rev F with readings; planted is rev E; drive config kept on save', async () => {
		const reef = (await demo.patchState('demo-reef', {}))!;
		expect(reef.modules[0].kind).toBe('regulated');
		expect(reef.modules[0].power).toMatchObject({ vout: 12, setV: 12, status: 'ok', fault: null });
		expect(reef.modules[0].power!.vin!).toBeGreaterThan(14.5);
		const planted = (await demo.patchState('demo-planted', {}))!;
		expect(planted.modules[0].kind).toBe('fixed');
		expect(planted.modules[0].power).toBeUndefined();
		const cfg = await demo.getConfig('demo-reef');
		expect(cfg.drive).toEqual(DRIVE_DEFAULTS);
		await demo.putConfig('demo-reef', { ...cfg, drive: { ...DRIVE_DEFAULTS, mode: 'manual', setV: 12.8 } });
		expect(((await demo.patchState('demo-reef', {}))!).modules[0].power!.vout).toBe(12.8);
		const { drive: _drop, ...noDrive } = cfg;
		await demo.putConfig('demo-reef', noDrive);
		expect((await demo.getConfig('demo-reef')).drive!.setV).toBe(12.8);
	});
});
