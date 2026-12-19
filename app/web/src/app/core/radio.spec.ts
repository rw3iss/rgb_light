import { TestBed } from '@angular/core/testing';
import { DemoSimulator } from './demo-simulator.service';
import { DeviceStore } from './device-store.service';
import type { DeviceView } from './models';
import { fmtCountdown, radioActions, radioChips, radioConfig, sleepLeftS, tankIdFromUrl, validateRadio, viewMessage, withNetworkSettings } from './radio';
import { RADIO_DEFAULTS, type RadioConfig, type RadioStatus, defaultConfig } from './shared';

const status = (p: Partial<RadioStatus> = {}): RadioStatus => ({ mode: 'ble', network: 'home', wifi: 'off', ble: true, bleClients: 0, sleepInS: -1, wake: 'none', apClients: 0, ...p });

function view(p: Partial<DeviceView> = {}, radio?: RadioStatus): DeviceView {
	return {
		id: 't1',
		name: 'Tank',
		url: '',
		source: 'mdns',
		online: true,
		info: radio ? ({ radio } as DeviceView['info']) : null,
		state: null,
		config: null,
		schedule: null,
		scenes: null,
		stateAt: 0,
		asleep: false,
		bleSeen: false,
		radioAt: 0,
		...p,
	};
}

describe('radioConfig / validateRadio', () => {
	it('a missing config.radio means RADIO_DEFAULTS', () => {
		expect(radioConfig(defaultConfig())).toEqual(RADIO_DEFAULTS);
		expect(radioConfig({ ...defaultConfig(), radio: { ...RADIO_DEFAULTS, mode: 'wifi' } }).mode).toBe('wifi');
	});

	it('accepts the defaults', () => {
		expect(validateRadio(RADIO_DEFAULTS)).toEqual({});
	});

	it('checks the awake window and sync ranges', () => {
		const e = validateRadio({ ...RADIO_DEFAULTS, awakeMin: 0, syncH: 169 });
		expect(Object.keys(e).sort()).toEqual(['awakeMin', 'syncH']);
		expect(validateRadio({ ...RADIO_DEFAULTS, awakeMin: 120, syncH: 0 })).toEqual({});
		expect(validateRadio({ ...RADIO_DEFAULTS, awakeMin: 2.5 }).awakeMin).toBeTruthy();
		expect(validateRadio({ ...RADIO_DEFAULTS, awakeMin: NaN }).awakeMin).toBeTruthy();
		expect(validateRadio({ ...RADIO_DEFAULTS, bleIntervalS: 0 }).bleIntervalS).toBeTruthy();
		expect(validateRadio({ ...RADIO_DEFAULTS, bleIntervalS: 11 }).bleIntervalS).toBeTruthy();
		expect(validateRadio({ ...RADIO_DEFAULTS, bleIntervalS: 10 })).toEqual({});
		expect(validateRadio({ ...RADIO_DEFAULTS, network: 'shared', sharedPass: 'secret123', sharedSsid: 'é'.repeat(17) }).sharedSsid).toBeTruthy();
	});

	it('requires a name and an 8..63 char password for the shared network', () => {
		const shared: RadioConfig = { ...RADIO_DEFAULTS, network: 'shared' };
		expect(validateRadio(shared).sharedPass).toMatch(/required/);
		expect(validateRadio({ ...shared, sharedPass: 'short' }).sharedPass).toBeTruthy();
		expect(validateRadio({ ...shared, sharedPass: 'x'.repeat(64) }).sharedPass).toBeTruthy();
		expect(validateRadio({ ...shared, sharedPass: 'goodpass1' })).toEqual({});
		expect(validateRadio({ ...shared, sharedPass: 'goodpass1', sharedSsid: '  ' }).sharedSsid).toBeTruthy();
		expect(validateRadio({ ...shared, sharedPass: 'pässwörd1' }).sharedPass).toBeTruthy();
	});

	it('home network: empty password allowed, a set one must still be valid', () => {
		expect(validateRadio({ ...RADIO_DEFAULTS, sharedPass: '' })).toEqual({});
		expect(validateRadio({ ...RADIO_DEFAULTS, sharedPass: 'abc' }).sharedPass).toBeTruthy();
		expect(validateRadio({ ...RADIO_DEFAULTS, sharedSsid: 'x'.repeat(33) }).sharedSsid).toBeTruthy();
	});

	it('withNetworkSettings copies only network, ssid and password', () => {
		const target = { ...defaultConfig('B'), radio: { ...RADIO_DEFAULTS, mode: 'wifi' as const, awakeMin: 30 } };
		const src: RadioConfig = { ...RADIO_DEFAULTS, network: 'shared', sharedSsid: 'Reefs', sharedPass: 'secret123', awakeMin: 5 };
		const out = withNetworkSettings(target, src);
		expect(out.radio).toEqual({ ...target.radio, network: 'shared', sharedSsid: 'Reefs', sharedPass: 'secret123' });
		expect(out.name).toBe('B');
		expect(withNetworkSettings(defaultConfig(), src).radio?.mode).toBe('ble');
	});
});

describe('radio status chips and actions', () => {
	it('asleep tank: Asleep · Bluetooth + BLE seen, Wake and hotspot only', () => {
		const v = view({ asleep: true, bleSeen: true, online: false });
		expect(radioChips(v, 0).map((c) => c.text)).toEqual(['Asleep · Bluetooth', 'BLE seen']);
		expect(radioActions(v)).toEqual({ wake: true, hotspot: true, sleep: false });
	});

	it('asleep in radio mode off', () => {
		const v = view({ asleep: true }, status({ mode: 'off', ble: false }));
		expect(radioChips(v, 0)[0].text).toBe('Asleep · radio off');
	});

	it('awake by request: Wi-Fi chip with a countdown from radioAt', () => {
		const v = view({ radioAt: 1000 }, status({ wifi: 'station', sleepInS: 125, wake: 'app' }));
		expect(radioChips(v, 1000 + 5000)[0].text).toBe('Wi-Fi · sleeps in 2:00');
		expect(radioActions(v)).toEqual({ wake: true, hotspot: true, sleep: true });
	});

	it('Wi-Fi always on: no countdown, no wake / sleep', () => {
		const v = view({}, status({ mode: 'wifi', wifi: 'station', ble: false, wake: 'always' }));
		expect(radioChips(v, 0).map((c) => c.text)).toEqual(['Wi-Fi']);
		expect(radioActions(v)).toEqual({ wake: false, hotspot: true, sleep: false });
	});

	it('hotspot, shared-net host and Bluetooth-only labels', () => {
		expect(radioChips(view({}, status({ wifi: 'hotspot', apClients: 1, sleepInS: 60 })), 0)[0].text).toBe('Hotspot · 1 joined · sleeps in 1:00');
		expect(radioChips(view({}, status({ wifi: 'host', network: 'shared', wake: 'peers' })), 0)[0].text).toBe('Shared-net host');
		expect(radioChips(view({}, status({ wifi: 'station', network: 'shared', sleepInS: -1 })), 0)[0].text).toBe('Shared net');
		expect(radioChips(view({}, status()), 0)[0].text).toBe('Bluetooth');
		expect(radioActions(view({}, status({ mode: 'wifi', wifi: 'hotspot', sleepInS: 60 })))).toEqual({ wake: true, hotspot: false, sleep: true });
	});

	it('older firmware without radio status: no chips, no actions', () => {
		expect(radioChips(view(), 0)).toEqual([]);
		expect(radioActions(view())).toEqual({ wake: false, hotspot: false, sleep: false });
	});

	it('countdown helpers', () => {
		expect(sleepLeftS(status({ sleepInS: 10 }), 0, 20_000)).toBe(0);
		expect(sleepLeftS(status({ sleepInS: -1 }), 0, 0)).toBe(-1);
		expect(sleepLeftS(undefined, 0, 0)).toBe(-1);
		expect(fmtCountdown(605)).toBe('10:05');
	});
});

describe('view message', () => {
	it('parses the tank id from the route', () => {
		expect(tankIdFromUrl('/tank/al-1')).toBe('al-1');
		expect(tankIdFromUrl('/tank/a%20b?x=1')).toBe('a b');
		expect(tankIdFromUrl('/library')).toBeNull();
		expect(tankIdFromUrl('/program/p1')).toBeNull();
	});

	it('lists the open tank only while the UI is visible', () => {
		expect(viewMessage(true, '/tank/al-1')).toEqual({ type: 'view', visible: true, open: ['al-1'] });
		expect(viewMessage(false, '/tank/al-1')).toEqual({ type: 'view', visible: false, open: [] });
		expect(viewMessage(true, '/')).toEqual({ type: 'view', visible: true, open: [] });
	});
});

describe('radio transports', () => {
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
	afterEach(() => {
		demo.stop();
		vi.restoreAllMocks();
	});

	it('demo tanks run Wi-Fi always on and report info.radio', async () => {
		expect(store.device('demo-reef')!.info!.radio).toMatchObject({ mode: 'wifi', wifi: 'station', sleepInS: -1 });
		expect((await demo.getConfig('demo-reef')).radio?.mode).toBe('wifi');
	});

	it('demo: hotspot opens for the window, sleep returns to the idle policy', async () => {
		const res = await store.radio('demo-reef', { op: 'hotspot', min: 2 });
		expect(res).toMatchObject({ ok: true, radio: { wifi: 'hotspot', wake: 'app' } });
		expect(store.device('demo-reef')!.info!.radio!.sleepInS).toBeGreaterThan(110);
		await store.radio('demo-reef', { op: 'sleep' });
		expect(store.device('demo-reef')!.info!.radio).toMatchObject({ wifi: 'station', sleepInS: -1 });
	});

	it('demo: radio config is stored; absent radio keeps it', async () => {
		const cfg = await demo.getConfig('demo-reef');
		await store.putConfig('demo-reef', { ...cfg, radio: { ...cfg.radio!, mode: 'ble', awakeMin: 3 } });
		expect((await demo.getConfig('demo-reef')).radio).toMatchObject({ mode: 'ble', awakeMin: 3 });
		const { radio: _drop, ...noRadio } = cfg;
		await demo.putConfig('demo-reef', noRadio);
		expect((await demo.getConfig('demo-reef')).radio?.mode).toBe('ble');
		const r = await store.radio('demo-reef', { op: 'wake' });
		expect(r.radio).toMatchObject({ mode: 'ble', wifi: 'station', wake: 'app', sleepInS: 180 });
	});

	it('http: wake POSTs to /api/devices/:id/wake and clears asleep', async () => {
		const radio = status({ wifi: 'station', sleepInS: 600, wake: 'app' });
		const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ ok: true, via: 'ble', radio }), { status: 200 }));
		store.setKnown([{ id: 'al-1', name: 'Real', url: 'http://10.0.0.5', source: 'mdns', online: false, lastSeen: 0, info: null, asleep: true, bleSeen: true }]);
		expect(store.device('al-1')!.asleep).toBe(true);
		await store.radio('al-1', { op: 'wake' });
		const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
		expect(url).toBe('/api/devices/al-1/wake');
		expect(JSON.parse(String(init.body))).toEqual({ op: 'wake' });
		expect(store.device('al-1')!.asleep).toBe(false);
	});

	it('http: 503 asleep shows the server detail', async () => {
		vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ error: 'asleep', detail: 'Tank is asleep; no BLE bridge.' }), { status: 503 }));
		store.setKnown([{ id: 'al-1', name: 'Real', url: 'http://10.0.0.5', source: 'mdns', online: false, lastSeen: 0, info: null, asleep: true }]);
		await expect(store.patchState('al-1', { power: true })).rejects.toThrow('Tank is asleep; no BLE bridge.');
		expect(store.lastError()?.message).toBe('Tank is asleep; no BLE bridge.');
	});
});
