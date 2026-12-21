import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { PANEL_LED_DEFAULTS, RADIO_DEFAULTS, type DeviceInfo, type DeviceState, type KnownDevice } from '@aqualight/shared';
import { bleNameForMac, isAquaLightName, mergeCompactState, parseCompactState } from '../src/ble/gatt';
import { aggregateViews, parseViewMsg, subscriptionFor, NO_VIEW } from '../src/devices/view';
import { startServer, type AquaServer } from '../src/server';
import { SimDevice, profileFor } from '../src/sim';
import { ValidationError, validateConfig, validatePanelLeds, validateRadio, validateRadioRequest, validateSubscribe } from '../src/sim/validate';
import { collectWs, req, sleep, tempDir } from './helpers';

const FAST_REGISTRY = { healthMs: 300, slowHealthMs: 600, wakeWaitMs: 3000, wakePollMs: 100, autoWakeMs: 300 };

async function until<T>(fn: () => T | Promise<T>, what: string, timeoutMs = 5000): Promise<T> {
	const end = Date.now() + timeoutMs;
	for (;;) {
		const v = await fn();
		if (v) return v;
		if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
		await sleep(50);
	}
}

// ------------------------------------------------------------------ BLE helpers
describe('BLE helpers', () => {
	it('maps a MAC to the advertised name', () => {
		expect(bleNameForMac('02:a1:5e:0a:bc:01')).toBe('AquaLight-0ABC01');
		expect(bleNameForMac('')).toBeNull();
		expect(isAquaLightName('AquaLight-0ABC01')).toBe(true);
		expect(isAquaLightName('AquaLight-XYZ')).toBe(false);
		expect(isAquaLightName('Speaker')).toBe(false);
	});

	it('validates and merges the compact state', () => {
		expect(parseCompactState({ p: 1, m: 'bogus', b: 1, e: 0, tod: 1, c: [] })).toBeNull();
		const c = parseCompactState({ p: 0, m: 'static', b: 0.4, e: 1, tod: 3600, c: [[0.1, 0.2, 0.3, 0.4, 0]] })!;
		const prev = { power: true, mode: 'schedule', master: 1, effectsEnabled: false, time: { tod: 0 }, strips: [{ id: 0, current: {}, target: {}, duty: [] }] } as unknown as DeviceState;
		const m = mergeCompactState(prev, c);
		expect(m).toMatchObject({ power: false, mode: 'static', master: 0.4, effectsEnabled: true, time: { tod: 3600 } });
		expect(m.strips[0].current).toEqual({ r: 0.1, g: 0.2, b: 0.3, w: 0.4, ww: 0 });
	});
});

// ------------------------------------------------------------------ views -> subscriptions
describe('UI view aggregation -> subscription policy', () => {
	const radioInfo = { radio: { mode: 'ble' } } as DeviceInfo;

	it('validates view messages', () => {
		expect(parseViewMsg({ type: 'view', visible: true, open: ['a', 'a', 'b'] })).toEqual({ visible: true, open: ['a', 'b'] });
		expect(parseViewMsg({ type: 'view', visible: 'yes', open: [] })).toBeNull();
		expect(parseViewMsg({ type: 'view', visible: true, open: [1] })).toBeNull();
		expect(parseViewMsg({ type: 'view', visible: true, open: ['x'.repeat(65)] })).toBeNull();
		expect(parseViewMsg({ type: 'view', visible: true, open: Array.from({ length: 65 }, (_, i) => `d${i}`) })).toBeNull();
		expect(parseViewMsg({ type: 'other' })).toBeNull();
		expect(parseViewMsg(null)).toBeNull();
	});

	it('aggregates: open pages of visible UIs only', () => {
		const v = aggregateViews([
			{ visible: true, open: ['a'] },
			{ visible: false, open: ['b'] },
			{ visible: true, open: ['c', 'a'] },
		]);
		expect(v.visible).toBe(true);
		expect([...v.open].sort()).toEqual(['a', 'c']);
		expect(aggregateViews([{ visible: false, open: ['a'] }])).toEqual({ visible: false, open: new Set() });
		expect(aggregateViews([])).toEqual(NO_VIEW);
	});

	it('maps a view to hz / awake per device', () => {
		const v = aggregateViews([{ visible: true, open: ['a'] }]);
		expect(subscriptionFor('a', radioInfo, v)).toEqual({ hz: 4, awake: true });
		expect(subscriptionFor('b', radioInfo, v)).toEqual({ hz: 0, awake: false });
		expect(subscriptionFor('a', radioInfo, aggregateViews([{ visible: false, open: ['a'] }]))).toEqual({ hz: 0, awake: false });
		expect(subscriptionFor('a', radioInfo, NO_VIEW)).toEqual({ hz: 0, awake: false });
		// old firmware (no info.radio): nothing is sent, it keeps its default rate
		expect(subscriptionFor('a', { id: 'a' } as DeviceInfo, v)).toBeNull();
		expect(subscriptionFor('a', null, v)).toBeNull();
	});
});

// ------------------------------------------------------------------ validation
describe('radio validation', () => {
	it('fills defaults and checks every limit', () => {
		expect(validateRadio({})).toEqual(RADIO_DEFAULTS);
		expect(validateRadio({ mode: 'wifi', awakeMin: 120, syncH: 0 })).toMatchObject({ mode: 'wifi', awakeMin: 120, syncH: 0 });
		const bad: unknown[] = [
			{ mode: 'zigbee' },
			{ network: 'mesh' },
			{ hotspot: 'always' },
			{ sharedSsid: '' },
			{ sharedSsid: 'x'.repeat(33) },
			{ sharedPass: 'short' },
			{ sharedPass: 'x'.repeat(64) },
			{ network: 'shared' },
			{ lowTx: 'yes' },
			{ awakeMin: '10' },
			{ syncH: null },
			{ sharedSsid: 'é'.repeat(17) }, // 34 bytes
			{ sharedPass: 'pässwört1' }, // not printable ASCII
			'radio',
		];
		for (const b of bad) expect(() => validateRadio(b), JSON.stringify(b)).toThrow(ValidationError);
		// numbers clamp (firmware rule)
		expect(validateRadio({ awakeMin: 0, syncH: 500, bleIntervalS: 0.4 })).toMatchObject({ awakeMin: 1, syncH: 168, bleIntervalS: 1 });
		expect(validateRadio({ awakeMin: 121, syncH: -1, bleIntervalS: 11 })).toMatchObject({ awakeMin: 120, syncH: 0, bleIntervalS: 10 });
		expect(validateRadio({ awakeMin: 1.6 }).awakeMin).toBe(2);
		expect(() => validateRadio({ network: 'shared', sharedPass: 'short' })).toThrow(/radio\.sharedPass/);
		expect(validateRadio({ network: 'shared', sharedPass: '12345678' })).toMatchObject({ network: 'shared', sharedPass: '12345678' });
		expect(validateRadio({ sharedPass: 'x'.repeat(63) }).sharedPass).toHaveLength(63);
	});

	it('config: radio absent keeps the previous one; present merges over it', () => {
		const base = profileFor(0).config('UTC0');
		const prev = { ...RADIO_DEFAULTS, mode: 'off' as const, awakeMin: 5 };
		expect(validateConfig(base, prev).radio).toEqual(prev);
		expect(validateConfig({ ...base, radio: { mode: 'ble' } }, prev).radio).toEqual({ ...prev, mode: 'ble' });
		expect(validateConfig({ ...base, radio: { awakeMin: 0 } }, prev).radio?.awakeMin).toBe(1);
		expect(() => validateConfig({ ...base, radio: { sharedSsid: '' } }, prev)).toThrow(/radio\.sharedSsid/);
	});

	it('panelLeds: defaults, clamping, bad values, absent keeps the previous one', () => {
		expect(validatePanelLeds({})).toEqual(PANEL_LED_DEFAULTS);
		expect(PANEL_LED_DEFAULTS).toEqual({ mode: 'on', idleS: 10, nightPct: 50, nightFrom: 18, nightTo: 6 });
		for (const mode of ['on', 'idle', 'night', 'off'] as const) expect(validatePanelLeds({ mode }).mode).toBe(mode);
		expect(validatePanelLeds({ idleS: 0, nightPct: 0, nightFrom: -1, nightTo: -9 })).toMatchObject({ idleS: 2, nightPct: 1, nightFrom: 0, nightTo: 0 });
		expect(validatePanelLeds({ idleS: 600, nightPct: 250, nightFrom: 24, nightTo: 99 })).toMatchObject({ idleS: 60, nightPct: 100, nightFrom: 23, nightTo: 23 });
		expect(validatePanelLeds({ idleS: 4.6 }).idleS).toBe(5);
		const bad = [5, null, { mode: 'dim' }, { mode: 1 }, { idleS: '10' }, { nightPct: true }, { nightFrom: '18' }];
		for (const b of bad) expect(() => validatePanelLeds(b), JSON.stringify(b)).toThrow(ValidationError);
		expect(() => validatePanelLeds({ mode: 'dim' })).toThrow(/panelLeds\.mode/);

		const base = profileFor(0).config('UTC0');
		const prev = { ...PANEL_LED_DEFAULTS, mode: 'night' as const, nightPct: 20 };
		expect(validateConfig(base, undefined, prev).panelLeds).toEqual(prev);
		expect(validateConfig(base).panelLeds).toBeUndefined();
		expect(validateConfig({ ...base, panelLeds: { mode: 'idle' } }, undefined, prev).panelLeds).toEqual({ ...prev, mode: 'idle' });
		expect(() => validateConfig({ ...base, panelLeds: { mode: 'blink' } }, undefined, prev)).toThrow(/panelLeds\.mode/);
	});

	it('radio requests and subscriptions', () => {
		expect(validateRadioRequest({ op: 'wake' })).toEqual({ op: 'wake' });
		expect(validateRadioRequest({ op: 'hotspot', min: 3 })).toEqual({ op: 'hotspot', min: 3 });
		expect(() => validateRadioRequest({ op: 'nap' })).toThrow(ValidationError);
		expect(validateRadioRequest({ op: 'wake', min: 0 })).toEqual({ op: 'wake', min: 1 });
		expect(validateRadioRequest({ op: 'wake', min: 500 })).toEqual({ op: 'wake', min: 120 });
		expect(() => validateRadioRequest({ op: 'wake', min: 'x' })).toThrow(ValidationError);
		expect(validateSubscribe({ hz: 0 })).toEqual({ hz: 0, awake: false });
		expect(validateSubscribe({ hz: 20, awake: true })).toEqual({ hz: 20, awake: true });
		expect(() => validateSubscribe({ hz: 21 })).toThrow(ValidationError);
		expect(() => validateSubscribe({ hz: 1, awake: 1 })).toThrow(ValidationError);
	});
});

// ------------------------------------------------------------------ simulator radio
describe('simulator radio', () => {
	let dir: string;
	let cleanup: () => Promise<void>;
	const sims: SimDevice[] = [];
	const make = async (opts: Partial<ConstructorParameters<typeof SimDevice>[0]> = {}) => {
		const sim = new SimDevice({ index: sims.length, profile: profileFor(sims.length), port: 0, dataDir: dir, ...opts });
		await sim.start();
		sims.push(sim);
		return sim;
	};
	const reachable = (sim: SimDevice) =>
		fetch(`${sim.url}/api/info`, { signal: AbortSignal.timeout(1000) }).then(
			() => true,
			() => false,
		);

	beforeAll(async () => {
		({ dir, cleanup } = await tempDir());
	});
	afterEach(async () => {
		await Promise.all(sims.splice(0).map((s) => s.stop()));
	});
	afterAll(async () => {
		await cleanup();
	});

	it("default sims stay in mode 'wifi' and report radio status", async () => {
		const sim = await make();
		const info = (await req(sim.url, '/api/info')).json as DeviceInfo;
		expect(info.radio).toMatchObject({ mode: 'wifi', wifi: 'station', ble: false, sleepInS: -1, wake: 'always' });
		expect((await req(sim.url, '/api/config')).json.radio).toMatchObject({ mode: 'wifi', awakeMin: 10 });
		expect((await req(sim.url, '/api/radio')).json).toMatchObject({ mode: 'wifi', wifi: 'station' });
		expect((await req(sim.url, '/api/radio', { method: 'POST', body: { op: 'nap' } })).status).toBe(400);
		const cfg = (await req(sim.url, '/api/config')).json;
		expect((await req(sim.url, '/api/config', { method: 'PUT', body: { ...cfg, radio: { network: 'shared' } } })).status).toBe(400);
		expect((await req(sim.url, '/api/radio', { method: 'POST', body: { op: 'sleep' } })).json.mode).toBe('wifi');
		await sleep(50);
		expect(await reachable(sim)).toBe(true); // mode 'wifi' never sleeps
	});

	it('sim stores panelLeds: returned by default, absent on PUT keeps it, partial merges', async () => {
		const sim = await make();
		const cfg = (await req(sim.url, '/api/config')).json;
		expect(cfg.panelLeds).toEqual(PANEL_LED_DEFAULTS);
		const { panelLeds: _drop, ...noLeds } = cfg;
		let put = await req(sim.url, '/api/config', { method: 'PUT', body: { ...noLeds, panelLeds: { mode: 'night', nightPct: 30 } } });
		expect(put.json.panelLeds).toEqual({ ...PANEL_LED_DEFAULTS, mode: 'night', nightPct: 30 });
		put = await req(sim.url, '/api/config', { method: 'PUT', body: { ...noLeds, name: 'LED test' } });
		expect(put.json.panelLeds).toMatchObject({ mode: 'night', nightPct: 30 });
		expect((await req(sim.url, '/api/config', { method: 'PUT', body: { ...noLeds, panelLeds: { mode: 'dim' } } })).status).toBe(400);
	});

	it("mode 'ble': sleeps after the awake window; only a radio wake brings Wi-Fi back", async () => {
		const sim = await make({ radioMode: 'ble', awakeMs: 400 });
		const st = (await req(sim.url, '/api/radio')).json;
		expect(st).toMatchObject({ mode: 'ble', wifi: 'station', ble: true, wake: 'boot' });
		expect(st.sleepInS).toBeGreaterThanOrEqual(0);
		expect(sim.bleName).toBe(bleNameForMac(sim.mac));
		await until(async () => !(await reachable(sim)), 'sleep');
		expect(sim.awake).toBe(false);
		expect(sim.bleAdvertising()).toBe(true);
		// panel works while asleep; BLE reads the compact state without Wi-Fi
		sim.pressButton('down');
		expect(sim.compactState()).toMatchObject({ p: 1, b: 0.9 });
		expect(parseCompactState(sim.compactState())).toBeTruthy();
		// activity only extends an open window: a BLE state command does not wake Wi-Fi
		sim.bleCommand({ type: 'state', data: { master: 0.5 } });
		expect(sim.awake).toBe(false);
		expect(await reachable(sim)).toBe(false);
		sim.bleCommand({ type: 'radio', op: 'wake' });
		expect(await reachable(sim)).toBe(true);
		expect((await req(sim.url, '/api/radio')).json).toMatchObject({ wifi: 'station', wake: 'app' });
		expect(() => sim.bleCommand({ type: 'nope' })).toThrow(/unknown op/);
	});

	it('hz 0 pushes only after changes; awake:true holds Wi-Fi', async () => {
		const sim = await make({ radioMode: 'ble', awakeMs: 300 });
		const ws = new WebSocket(`${sim.url.replace('http', 'ws')}/ws`);
		const msgs: { type: string; ok?: boolean }[] = [];
		ws.on('message', (raw) => msgs.push(JSON.parse(raw.toString())));
		await new Promise((r) => ws.once('open', r));
		ws.send(JSON.stringify({ type: 'subscribe', hz: 0, awake: true }));
		await until(() => msgs.some((m) => m.type === 'ack'), 'ack');
		const before = msgs.filter((m) => m.type === 'state').length;
		await sleep(700); // > awake window: held awake, and no periodic pushes
		expect(msgs.filter((m) => m.type === 'state').length).toBe(before);
		expect(await reachable(sim)).toBe(true);
		expect((await req(sim.url, '/api/radio')).json.sleepInS).toBe(-1);
		sim.pressButton('up');
		await until(() => msgs.filter((m) => m.type === 'state').length === before + 1, 'state after change');
		ws.close();
		await until(async () => !(await reachable(sim)), 'sleep after the holder left');
	});
});

// ------------------------------------------------------------------ local server
describe('local server: asleep tanks + sim BLE bridge', () => {
	let srv: AquaServer;
	let base: string;
	let cleanup: () => Promise<void>;
	let id: string;
	const dev = () => srv.registry.get(id)!;

	beforeAll(async () => {
		const t = await tempDir();
		cleanup = t.cleanup;
		srv = await startServer({
			port: 0,
			host: '127.0.0.1',
			home: t.dir,
			simDevices: 1,
			simBasePort: 0,
			discovery: false,
			webDist: join(t.dir, 'no-web'),
			ble: 'sim',
			simRadio: 'ble',
			simAwakeMs: 500,
			registry: FAST_REGISTRY,
		});
		base = `http://127.0.0.1:${srv.port}`;
		id = srv.sims[0].id;
	});
	afterAll(async () => {
		await srv.stop();
		await cleanup();
	});

	it('marks a sleeping tank asleep (not offline), keeps its state, stops polling', async () => {
		expect(dev().info?.radio?.mode).toBe('ble');
		await until(() => srv.registry.latestState(id), 'first state');
		await until(() => dev().asleep, 'asleep');
		expect(dev()).toMatchObject({ online: false, asleep: true });
		expect(dev().info?.radio).toMatchObject({ wifi: 'off', sleepInS: -1, wake: 'none' });
		expect(srv.registry.latestState(id)).toBeTruthy();
		expect(srv.registry.linkMode(id)).toBe('stopped');
		await until(() => dev().bleSeen, 'bleSeen');
		const list = (await req(base, '/api/devices')).json as KnownDevice[];
		expect(list[0]).toMatchObject({ id, online: false, asleep: true, bleSeen: true });
	});

	it('proxy wakes an asleep tank over BLE, then forwards', async () => {
		await until(() => dev().asleep, 'asleep');
		const r = await req(base, `/api/devices/${id}/api/state`);
		expect(r.status).toBe(200);
		expect(r.json.strips.length).toBeGreaterThan(0);
		expect(dev()).toMatchObject({ online: true, asleep: false });
	});

	it('POST /wake: over BLE when asleep, over Wi-Fi when awake; validates the body', async () => {
		expect((await req(base, `/api/devices/${id}/wake`, { method: 'POST', body: { op: 'nap' } })).status).toBe(400);
		expect((await req(base, `/api/devices/${id}/wake`, { method: 'POST', body: { min: 'soon' } })).status).toBe(400);
		expect((await req(base, '/api/devices/nope/wake', { method: 'POST' })).status).toBe(404);
		await until(() => dev().asleep, 'asleep');
		const a = await req(base, `/api/devices/${id}/wake`, { method: 'POST' });
		expect(a.status).toBe(200);
		expect(a.json).toMatchObject({ ok: true, via: 'ble', radio: { wifi: 'station', wake: 'app' } });
		const b = await req(base, `/api/devices/${id}/wake`, { method: 'POST', body: { op: 'wake', min: 500 } });
		expect(b.json).toMatchObject({ ok: true, via: 'wifi', radio: { mode: 'ble', wifi: 'station' } });
	});

	it('an open tank page wakes the tank, subscribes hz 4 + awake, and keeps it awake', async () => {
		await until(() => dev().asleep, 'asleep');
		const ws = new WebSocket(`ws://127.0.0.1:${srv.port}/ws`);
		await new Promise((r) => ws.once('open', r));
		ws.send(JSON.stringify({ type: 'view', visible: true, open: [id] }));
		await until(() => dev().online, 'auto-wake');
		await until(() => srv.registry.linkSubscription(id)?.hz === 4, 'hz 4');
		expect(srv.registry.linkSubscription(id)).toEqual({ hz: 4, awake: true });
		await sleep(900); // > awake window
		expect(dev().online).toBe(true);
		// tab hidden: hz 0, no hold -> the tank goes back to sleep
		ws.send(JSON.stringify({ type: 'view', visible: false, open: [id] }));
		await until(() => srv.registry.linkSubscription(id)?.hz === 0, 'hz 0');
		await until(() => dev().asleep, 'asleep again');
		ws.close();
	});

	it('the sim BLE bridge can read the compact state without waking Wi-Fi', async () => {
		await until(() => dev().asleep, 'asleep');
		const name = bleNameForMac(dev().info?.mac)!;
		expect(srv.ble?.has(name)).toBe(true);
		const c = await srv.ble!.readCompactState(name);
		expect(c.c).toHaveLength(srv.registry.latestState(id)!.strips.length);
		expect(dev().asleep).toBe(true);
	});

	it("re-sends devices when info.radio changes; mode 'wifi' keeps the tank online", async () => {
		const cfg = (await req(base, `/api/devices/${id}/api/config`)).json;
		const msgs = collectWs(
			`ws://127.0.0.1:${srv.port}/ws`,
			(m) => m.some((x) => x.type === 'devices' && x.data[0].info?.radio?.mode === 'wifi'),
			() => void req(base, `/api/devices/${id}/api/config`, { method: 'PUT', body: { ...cfg, radio: { mode: 'wifi' } } }),
		);
		await msgs;
		await sleep(900); // > awake window
		expect(dev()).toMatchObject({ online: true, asleep: false });
	});
});

describe('local server without a BLE bridge', () => {
	let srv: AquaServer;
	let base: string;
	let cleanup: () => Promise<void>;

	beforeAll(async () => {
		const t = await tempDir();
		cleanup = t.cleanup;
		srv = await startServer({
			port: 0,
			host: '127.0.0.1',
			home: t.dir,
			simDevices: 1,
			simBasePort: 0,
			discovery: false,
			webDist: join(t.dir, 'no-web'),
			ble: 'off',
			simRadio: 'ble',
			simAwakeMs: 400,
			registry: FAST_REGISTRY,
		});
		base = `http://127.0.0.1:${srv.port}`;
	});
	afterAll(async () => {
		await srv.stop();
		await cleanup();
	});

	it('answers 503 asleep with a helpful detail', async () => {
		const id = srv.sims[0].id;
		await until(() => srv.registry.get(id)?.asleep, 'asleep');
		const r = await req(base, `/api/devices/${id}/api/state`);
		expect(r.status).toBe(503);
		expect(r.json.error).toBe('asleep');
		expect(r.json.detail).toMatch(/POWER \+ MODE for 3 s/);
		expect(r.json.detail).toMatch(/no Bluetooth bridge/);
		const w = await req(base, `/api/devices/${id}/wake`, { method: 'POST', body: {} });
		expect(w.status).toBe(503);
		expect(w.json.error).toBe('asleep');
		expect(srv.registry.get(id)).toMatchObject({ online: false, asleep: true });
	});
});
