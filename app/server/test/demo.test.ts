import { join } from 'node:path';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/http/app';
import { DeviceRegistry } from '../src/devices/registry';
import { JsonStore } from '../src/store/store';
import { req, tempDir } from './helpers';

describe('demo mode', () => {
	let base: string;
	let server: Server;
	let cleanup: () => Promise<void>;
	beforeAll(async () => {
		const t = await tempDir();
		cleanup = t.cleanup;
		const app = createApp({ registry: new DeviceRegistry(t.dir), store: new JsonStore(join(t.dir, 'store')), webDist: join(t.dir, 'nope'), discover: () => {}, demo: true });
		server = app.listen(0, '127.0.0.1');
		await new Promise((r) => server.once('listening', r));
		base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
	});
	afterAll(async () => {
		server.close();
		await cleanup();
	});

	it('blocks adding devices by URL, removing devices and scans', async () => {
		expect((await req(base, '/api/devices', { method: 'POST', body: { url: 'http://127.0.0.1:5432' } })).status).toBe(403);
		expect((await req(base, '/api/devices/x', { method: 'DELETE' })).status).toBe(403);
		expect((await req(base, '/api/discover', { method: 'POST' })).status).toBe(403);
	});
	it('still lists devices', async () => {
		expect((await req(base, '/api/devices')).status).toBe(200);
	});
});
