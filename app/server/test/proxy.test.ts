import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { defaultSchedule, type KnownDevice, type LocalServerMsg } from '@aqualight/shared';
import { startServer, type AquaServer } from '../src/server';
import { collectWs, req, tempDir } from './helpers';

describe('local server with simulated devices', () => {
	let srv: AquaServer;
	let base: string;
	let cleanup: () => Promise<void>;
	let devices: KnownDevice[];

	beforeAll(async () => {
		const t = await tempDir();
		cleanup = t.cleanup;
		srv = await startServer({ port: 0, host: '127.0.0.1', home: t.dir, simDevices: 2, simBasePort: 0, discovery: false, webDist: join(t.dir, 'no-web') });
		base = `http://127.0.0.1:${srv.port}`;
		devices = (await req(base, '/api/devices')).json;
	});
	afterAll(async () => {
		await srv.stop();
		await cleanup();
	});

	it('lists the simulated devices as online', () => {
		expect(devices).toHaveLength(2);
		for (const d of devices) expect(d).toMatchObject({ source: 'sim', online: true });
		expect(devices.map((d) => d.name).sort()).toEqual(['Living room reef 48in', 'Office nano 18in']);
		expect(devices[0].info?.model).toBe('aqualight-sim');
	});

	it('proxies GET to the device API', async () => {
		const d = devices[0];
		const r = await req(base, `/api/devices/${d.id}/api/state`);
		expect(r.status).toBe(200);
		expect(r.headers.get('content-type')).toMatch(/application\/json/);
		expect(r.json.strips.length).toBeGreaterThan(0);
		expect((await req(base, `/api/devices/${d.id}/api/info`)).json.id).toBe(d.id);
	});

	it('proxies PUT / POST bodies and device error statuses', async () => {
		const d = devices[1];
		const sched = { ...defaultSchedule(), name: 'Via proxy' };
		const put = await req(base, `/api/devices/${d.id}/api/schedule`, { method: 'PUT', body: sched });
		expect(put.status).toBe(200);
		expect(put.json.ok).toBe(true);
		expect((await req(base, `/api/devices/${d.id}/api/schedule`)).json.name).toBe('Via proxy');
		const post = await req(base, `/api/devices/${d.id}/api/state`, { method: 'POST', body: { master: 0.25 } });
		expect(post.json.master).toBe(0.25);
		const bad = await req(base, `/api/devices/${d.id}/api/state`, { method: 'POST', body: { master: 'x' } });
		expect(bad.status).toBe(400);
		expect(bad.json.error).toMatch(/master/);
		expect((await req(base, `/api/devices/${d.id}/api/missing`)).status).toBe(404);
	});

	it('POST /api/devices/:id/sim/button emulates the front panel', async () => {
		const d = devices[0];
		const r = await req(base, `/api/devices/${d.id}/sim/button`, { method: 'POST', body: { button: 'mode' } });
		expect(r.status).toBe(200);
		expect(r.json).toMatchObject({ lastChange: 'panel', mode: 'static', sceneIndex: 0 });
		expect((await req(base, `/api/devices/${d.id}/sim/button`, { method: 'POST', body: { button: 'nope' } })).status).toBe(400);
		expect((await req(base, '/api/devices/al-nope/sim/button', { method: 'POST', body: { button: 'up' } })).status).toBe(404);
		const scenes = (await req(base, `/api/devices/${d.id}/api/scenes`)).json;
		expect(scenes.map((x: { name: string }) => x.name)).toEqual(['Daylight', 'Actinic', 'Sunset', 'Moonlight']);
	});

	it('404 for an unknown device, 502 when the device is offline', async () => {
		expect((await req(base, '/api/devices/al-nope/api/state')).status).toBe(404);
		const sim = srv.sims[1];
		await sim.stop();
		await srv.registry.checkAll();
		const dev = (await req(base, '/api/devices')).json.find((x: KnownDevice) => x.id === sim.id);
		expect(dev.online).toBe(false);
		const r = await req(base, `/api/devices/${sim.id}/api/state`);
		expect(r.status).toBe(502);
		expect(r.json.error).toMatch(/offline/);
	});

	it('UI WebSocket sends devices then deviceState messages', async () => {
		const id = devices.find((d) => d.id === srv.sims[0].id)!.id;
		// open tank page -> the server subscribes that tank at 4 Hz (others get hz 0: state on change only)
		const msgs = (await collectWs(
			`ws://127.0.0.1:${srv.port}/ws`,
			(m) => m.filter((x) => x.type === 'deviceState' && x.id === id).length >= 3,
			(ws) => ws.send(JSON.stringify({ type: 'view', visible: true, open: [id] })),
		)) as LocalServerMsg[];
		expect(msgs[0].type).toBe('devices');
		// on connect: last known state of every device (incl. the offline one), then live updates
		const states = msgs.filter((m): m is Extract<LocalServerMsg, { type: 'deviceState' }> => m.type === 'deviceState' && m.id === id);
		expect(states[0].data.strips.length).toBe(5);
	});

	it('manual add rejects unreachable URLs; delete forgets devices', async () => {
		const r = await req(base, '/api/devices', { method: 'POST', body: { url: 'http://127.0.0.1:1' } });
		expect(r.status).toBe(502);
		expect((await req(base, '/api/devices', { method: 'POST', body: {} })).status).toBe(400);
		const manual = await req(base, '/api/devices', { method: 'POST', body: { url: srv.sims[0].url.replace('http://', '') + '/' } });
		expect(manual.status).toBe(201);
		expect(manual.json).toMatchObject({ id: srv.sims[0].id, source: 'manual', online: true });
		expect((await req(base, `/api/devices/${srv.sims[1].id}`, { method: 'DELETE' })).json).toEqual({ ok: true });
		expect((await req(base, '/api/devices')).json).toHaveLength(1);
		expect((await req(base, `/api/devices/${srv.sims[1].id}`, { method: 'DELETE' })).status).toBe(404);
	});

	it('serves a placeholder page when the web build is missing; unknown API = 404 JSON', async () => {
		const r = await req(base, '/some/route');
		expect(r.status).toBe(200);
		expect(r.text).toContain('web UI is not built');
		const api = await req(base, '/api/nothing');
		expect(api.status).toBe(404);
		expect(api.json.error).toBe('not found');
		expect((await req(base, '/api/discover', { method: 'POST' })).status).toBe(202);
	});
});
