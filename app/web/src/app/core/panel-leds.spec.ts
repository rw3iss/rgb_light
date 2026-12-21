import { TestBed } from '@angular/core/testing';
import { DemoSimulator } from './demo-simulator.service';
import { DeviceStore } from './device-store.service';
import { fmtHour, nightWindowText, panelLedsConfig, panelLedsValid, validatePanelLeds } from './panel-leds';
import { PANEL_LED_DEFAULTS, defaultConfig } from './shared';

describe('panelLedsConfig / validatePanelLeds', () => {
	it('a missing config.panelLeds means PANEL_LED_DEFAULTS', () => {
		expect(panelLedsConfig(null)).toEqual(PANEL_LED_DEFAULTS);
		expect(panelLedsConfig(defaultConfig())).toEqual(PANEL_LED_DEFAULTS);
		expect(panelLedsConfig({ ...defaultConfig(), panelLeds: { ...PANEL_LED_DEFAULTS, mode: 'off' } }).mode).toBe('off');
		expect(PANEL_LED_DEFAULTS).toEqual({ mode: 'on', idleS: 10, nightPct: 50, nightFrom: 18, nightTo: 6 });
	});

	it('defaults are valid in every mode', () => {
		for (const mode of ['on', 'idle', 'night', 'off'] as const) expect(validatePanelLeds({ ...PANEL_LED_DEFAULTS, mode })).toEqual({});
	});

	it('idle seconds 2..60 (integer), checked only in mode idle', () => {
		const idle = { ...PANEL_LED_DEFAULTS, mode: 'idle' as const };
		expect(validatePanelLeds({ ...idle, idleS: 2 })).toEqual({});
		expect(validatePanelLeds({ ...idle, idleS: 60 })).toEqual({});
		expect(validatePanelLeds({ ...idle, idleS: 1 }).idleS).toBeTruthy();
		expect(validatePanelLeds({ ...idle, idleS: 61 }).idleS).toBeTruthy();
		expect(validatePanelLeds({ ...idle, idleS: 2.5 }).idleS).toBeTruthy();
		expect(validatePanelLeds({ ...idle, idleS: NaN }).idleS).toBeTruthy();
		expect(validatePanelLeds({ ...PANEL_LED_DEFAULTS, mode: 'on', idleS: NaN })).toEqual({});
	});

	it('night % 1..100 and hours 0..23, checked only in mode night', () => {
		const night = { ...PANEL_LED_DEFAULTS, mode: 'night' as const };
		expect(validatePanelLeds({ ...night, nightPct: 1, nightFrom: 0, nightTo: 23 })).toEqual({});
		expect(validatePanelLeds({ ...night, nightPct: 0 }).nightPct).toBeTruthy();
		expect(validatePanelLeds({ ...night, nightPct: 101 }).nightPct).toBeTruthy();
		expect(validatePanelLeds({ ...night, nightFrom: 24 }).nightFrom).toBeTruthy();
		expect(validatePanelLeds({ ...night, nightTo: -1 }).nightTo).toBeTruthy();
		expect(validatePanelLeds({ ...night, nightTo: 6.5 }).nightTo).toBeTruthy();
		expect(panelLedsValid({ ...night, nightPct: NaN })).toBe(false);
		expect(validatePanelLeds({ ...PANEL_LED_DEFAULTS, mode: 'idle', nightPct: 0 })).toEqual({});
	});

	it('formats the night window', () => {
		expect(fmtHour(6)).toBe('06:00');
		expect(nightWindowText(18, 6)).toBe('18:00 → 06:00 (12 h)');
		expect(nightWindowText(2, 5)).toBe('02:00 → 05:00 (3 h)');
		expect(nightWindowText(7, 7)).toBe('all day');
	});
});

describe('panel LEDs in the demo simulator', () => {
	let store: DeviceStore;
	let demo: DemoSimulator;

	beforeEach(() => {
		localStorage.clear();
		TestBed.configureTestingModule({});
		store = TestBed.inject(DeviceStore);
		demo = TestBed.inject(DemoSimulator);
		demo.start();
		store.setKnown(demo.devices(), 'demo');
	});
	afterEach(() => demo.stop());

	it('demo tanks return panelLeds; stored on save; absent keeps it', async () => {
		const cfg = await demo.getConfig('demo-reef');
		expect(cfg.panelLeds).toEqual(PANEL_LED_DEFAULTS);
		await store.putConfig('demo-reef', { ...cfg, panelLeds: { ...PANEL_LED_DEFAULTS, mode: 'night', nightPct: 25 } });
		expect((await demo.getConfig('demo-reef')).panelLeds).toMatchObject({ mode: 'night', nightPct: 25 });
		const { panelLeds: _drop, ...noLeds } = cfg;
		await demo.putConfig('demo-reef', noLeds);
		expect((await demo.getConfig('demo-reef')).panelLeds).toMatchObject({ mode: 'night', nightPct: 25 });
	});
});
