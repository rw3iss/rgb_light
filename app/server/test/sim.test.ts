import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { defaultSchedule, type DeviceState, type Schedule } from '@aqualight/shared';
import { SimDevice, profileFor } from '../src/sim';
import { collectWs, req, sleep, tempDir } from './helpers';

describe('simulated device API', () => {
	let dir: string;
	let cleanup: () => Promise<void>;
	let sim: SimDevice;
	let base: string;

	beforeAll(async () => {
		({ dir, cleanup } = await tempDir());
		sim = new SimDevice({ index: 1, profile: profileFor(1), port: 0, dataDir: dir });
		await sim.start();
		base = sim.url;
	});
	afterAll(async () => {
		await sim.stop();
		await cleanup();
	});

	it('GET /api/info describes the sim', async () => {
		const { status, json, headers } = await req(base, '/api/info');
		expect(status).toBe(200);
		expect(headers.get('access-control-allow-origin')).toBe('*');
		expect(json).toMatchObject({ id: 'al-02a15e000002', name: 'Office nano 18in', model: 'aqualight-sim', protocol: 1, channels: 16, ble: false });
		expect(json.modules).toHaveLength(4);
		expect(json.modules[0]).toMatchObject({ index: 0, addr: 0x40, present: true });
		expect(json.modules[1].present).toBe(false);
	});

	it('GET /api/state returns a full DeviceState', async () => {
		const s = (await req(base, '/api/state')).json as DeviceState;
		expect(s).toMatchObject({ power: true, mode: 'schedule', master: 1, sceneIndex: -1, preview: null });
		expect(['boot', 'app']).toContain(s.lastChange);
		expect(s.strips.map((x) => x.id)).toEqual([0, 1]);
		expect(s.strips[0].duty).toHaveLength(4); // rgbw
		expect(s.strips[1].duty).toHaveLength(3); // rgb
		expect(s.time.valid).toBe(true);
		expect(s.time.tod).toBeGreaterThanOrEqual(0);
		expect(s.time.tod).toBeLessThan(86400);
	});

	it('PUT /api/schedule then GET returns it (keys sorted) and switches to schedule mode', async () => {
		await req(base, '/api/state', { method: 'POST', body: { mode: 'off' } });
		const sched: Schedule = {
			version: 1,
			name: 'Test day',
			transitionMs: 500,
			timelines: [
				{
					strip: 0,
					keys: [
						{ t: 43200, c: { r: 1, g: 1, b: 1, w: 1 }, i: 1, ease: 'linear' },
						{ t: 3600, c: { r: 0, g: 0, b: 0.5, w: 0 }, i: 0.5 },
					],
				},
			],
			effects: [],
		};
		const put = await req(base, '/api/schedule', { method: 'PUT', body: sched });
		expect(put.status).toBe(200);
		expect(put.json.ok).toBe(true);
		expect(put.json.bytes).toBe(JSON.stringify(sched).length);
		const got = (await req(base, '/api/schedule')).json as Schedule;
		expect(got.name).toBe('Test day');
		expect(got.timelines[0].keys.map((k) => k.t)).toEqual([3600, 43200]);
		const st = (await req(base, '/api/state')).json as DeviceState;
		expect(st.mode).toBe('schedule');
		expect(st.scheduleName).toBe('Test day');
		expect(st.lastChange).toBe('app');
	});

	it('rejects invalid schedules with 400', async () => {
		const bad = { ...defaultSchedule(), timelines: [{ strip: 0, keys: [{ t: 90000, c: { r: 0, g: 0, b: 0, w: 0 }, i: 1 }] }] };
		const r = await req(base, '/api/schedule', { method: 'PUT', body: bad });
		expect(r.status).toBe(400);
		expect(r.json.error).toMatch(/keys\[0\]\.t/);
		expect((await req(base, '/api/schedule', { method: 'PUT', raw: '{', headers: { 'content-type': 'application/json' } })).status).toBe(400);
		expect((await req(base, '/api/schedule', { method: 'PUT', raw: 'x'.repeat(33 * 1024) })).status).toBe(413);
	});

	it('POST /api/state applies a patch and returns the new state', async () => {
		const r = await req(base, '/api/state', {
			method: 'POST',
			body: { master: 0.5, static: [{ strip: 1, c: { r: 1, g: 0, b: 0, w: 0 }, i: 0.8 }] },
		});
		expect(r.status).toBe(200);
		const s = r.json as DeviceState;
		expect(s.master).toBe(0.5);
		expect(s.mode).toBe('static');
		expect(s.strips[1].target).toMatchObject({ r: 0.8, g: 0, b: 0 });
		await sleep(1000); // static fade = 800 ms
		const after = (await req(base, '/api/state')).json as DeviceState;
		expect(after.strips[1].current.r).toBeCloseTo(0.8, 2);
		expect(after.strips[1].duty[0]).toBeGreaterThan(0);
		expect((await req(base, '/api/state', { method: 'POST', body: { master: 2 } })).status).toBe(400);
		expect((await req(base, '/api/state', { method: 'POST', body: { mode: 'disco' } })).status).toBe(400);
	});

	it('scenes: GET / PUT and select by index', async () => {
		const scenes = (await req(base, '/api/scenes')).json;
		expect(scenes.length).toBeGreaterThan(0);
		const mine = [{ name: 'Red', strips: [{ strip: 0, c: { r: 1, g: 0, b: 0, w: 0 }, i: 1 }], effect: scenes[0].effect }];
		expect((await req(base, '/api/scenes', { method: 'PUT', body: mine })).json).toEqual({ ok: true });
		expect((await req(base, '/api/scenes')).json).toEqual(mine);
		const s = (await req(base, '/api/state', { method: 'POST', body: { scene: 0 } })).json as DeviceState;
		expect(s).toMatchObject({ mode: 'static', sceneIndex: 0 });
		expect(s.static).toEqual(mine[0].strips);
		expect((await req(base, '/api/state', { method: 'POST', body: { scene: 5 } })).status).toBe(400);
		const s2 = (await req(base, '/api/state', { method: 'POST', body: { mode: 'schedule' } })).json as DeviceState;
		expect(s2.sceneIndex).toBe(-1);
	});

	it('simulated panel button sets lastChange = panel', async () => {
		const s = (await req(base, '/api/sim/button', { method: 'POST', body: { button: 'down' } })).json as DeviceState;
		expect(s.lastChange).toBe('panel');
		const s2 = (await req(base, '/api/sim/button', { method: 'POST', body: { button: 'mode' } })).json as DeviceState;
		expect(s2).toMatchObject({ mode: 'static', sceneIndex: 0 });
		const s3 = (await req(base, '/api/state', { method: 'POST', body: { master: 1 } })).json as DeviceState;
		expect(s3.lastChange).toBe('app');
	});

	it('POST /api/time sets the clock and tz', async () => {
		const epoch = Date.UTC(2026, 5, 1, 12, 0, 0) / 1000; // 12:00 UTC
		const r = await req(base, '/api/time', { method: 'POST', body: { epoch, tz: 'EST5EDT,M3.2.0,M11.1.0' } });
		expect(r.status).toBe(200);
		expect(r.json).toMatchObject({ tz: 'EST5EDT,M3.2.0,M11.1.0', valid: true, source: 'api' });
		expect(Math.abs(r.json.epoch - epoch)).toBeLessThanOrEqual(1);
		expect(Math.abs(r.json.tod - 8 * 3600)).toBeLessThanOrEqual(1); // EDT = UTC-4
		const t = (await req(base, '/api/time')).json;
		expect(Math.abs(t.epoch - epoch)).toBeLessThanOrEqual(2);
		expect((await req(base, '/api/config')).json.tz).toBe('EST5EDT,M3.2.0,M11.1.0');
		expect((await req(base, '/api/time', { method: 'POST', body: { epoch: 'now' } })).status).toBe(400);
	});

	it('config round-trip, wifi, identify, errors', async () => {
		const cfg = (await req(base, '/api/config')).json;
		cfg.name = 'Renamed nano';
		cfg.powerBudgetW = 20;
		expect((await req(base, '/api/config', { method: 'PUT', body: cfg })).json.name).toBe('Renamed nano');
		expect((await req(base, '/api/info')).json.name).toBe('Renamed nano');
		expect((await req(base, '/api/config', { method: 'PUT', body: { ...cfg, strips: [{ ...cfg.strips[0], channels: [1] }] } })).status).toBe(400);
		// position: preserved, normalized when missing, rejected when duplicate / out of range
		expect((await req(base, '/api/config')).json.strips.map((x: { position: number }) => x.position)).toEqual([0, 1]);
		const swapped = { ...cfg, strips: [{ ...cfg.strips[0], position: 1 }, { ...cfg.strips[1], position: 0 }] };
		expect((await req(base, '/api/config', { method: 'PUT', body: swapped })).json.strips.map((x: { position: number }) => x.position)).toEqual([1, 0]);
		const partial = { ...cfg, strips: [{ ...cfg.strips[0], position: undefined }, { ...cfg.strips[1], position: 0 }] };
		expect((await req(base, '/api/config', { method: 'PUT', body: partial })).json.strips.map((x: { position: number }) => x.position)).toEqual([1, 0]);
		const none = { ...cfg, strips: cfg.strips.map((x: object) => ({ ...x, position: undefined })) };
		expect((await req(base, '/api/config', { method: 'PUT', body: none })).json.strips.map((x: { position: number }) => x.position)).toEqual([0, 1]);
		expect((await req(base, '/api/config', { method: 'PUT', body: { ...cfg, strips: cfg.strips.map((x: object) => ({ ...x, position: 0 })) } })).status).toBe(400);
		expect((await req(base, '/api/config', { method: 'PUT', body: { ...cfg, strips: [{ ...cfg.strips[0], position: 5 }, cfg.strips[1]] } })).status).toBe(400);
		expect((await req(base, '/api/wifi', { method: 'POST', body: { ssid: 'home', pass: 'secret' } })).json).toEqual({ ok: true });
		expect((await req(base, '/api/identify', { method: 'POST' })).json).toEqual({ ok: true });
		expect((await req(base, '/api/nope')).status).toBe(404);
		expect((await req(base, '/api/info', { method: 'DELETE' })).status).toBe(405);
		expect((await req(base, '/')).text).toContain('Renamed nano');
	});

	it('WebSocket: info, state stream, acks and events', async () => {
		const msgs = await collectWs(
			base.replace('http', 'ws') + '/ws',
			(m) => m.filter((x) => x.type === 'ack').length >= 3 && m.some((x) => x.type === 'event'),
			(ws) => {
				ws.send(JSON.stringify({ type: 'subscribe', hz: 20 }));
				ws.send(JSON.stringify({ type: 'state', data: { effectsLevel: 0.3 } }));
				ws.send(JSON.stringify({ type: 'state', data: { master: 9 } }));
				void req(base, '/api/schedule', { method: 'PUT', body: defaultSchedule() });
			},
		);
		expect(msgs[0].type).toBe('info');
		expect(msgs[0].data.id).toBe(sim.id);
		expect(msgs.some((m) => m.type === 'state')).toBe(true);
		const acks = msgs.filter((m) => m.type === 'ack');
		expect(acks[0]).toEqual({ type: 'ack', op: 'subscribe', ok: true });
		expect(acks[1]).toEqual({ type: 'ack', op: 'state', ok: true });
		expect(acks[2]).toMatchObject({ op: 'state', ok: false });
		expect(msgs.find((m) => m.type === 'event')).toMatchObject({ event: 'schedule' });
		expect((await req(base, '/api/state')).json.effectsLevel).toBe(0.3);
	});

	it('streams state at about 5 Hz by default', async () => {
		const t0 = Date.now();
		const msgs = await collectWs(base.replace('http', 'ws') + '/ws', (m) => m.filter((x) => x.type === 'state').length >= 6);
		const dt = Date.now() - t0;
		expect(msgs.filter((m) => m.type === 'state').length).toBe(6);
		expect(dt).toBeGreaterThan(800); // first state is immediate, then 5 more at 200 ms
		expect(dt).toBeLessThan(2000);
	});

	it('persists config + schedule + state across restarts', async () => {
		await req(base, '/api/schedule', { method: 'PUT', body: { ...defaultSchedule(), name: 'Persist me' } });
		await req(base, '/api/state', { method: 'POST', body: { master: 0.42 } });
		await sim.stop();
		const again = new SimDevice({ index: 1, profile: profileFor(1), port: 0, dataDir: dir });
		await again.start();
		try {
			const s = (await req(again.url, '/api/state')).json as DeviceState;
			expect(s.scheduleName).toBe('Persist me');
			expect(s.master).toBe(0.42);
			expect(s.lastChange).toBe('boot');
			expect((await req(again.url, '/api/info')).json.name).toBe('Renamed nano');
		} finally {
			sim = again; // afterAll stops it
		}
	});
});
