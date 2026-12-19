import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/http/app';
import { DeviceRegistry } from '../src/devices/registry';
import { JsonStore } from '../src/store/store';
import { req, tempDir } from './helpers';

describe('static web UI', () => {
	let base: string;
	let server: Server;
	let cleanup: () => Promise<void>;
	beforeAll(async () => {
		const t = await tempDir();
		cleanup = t.cleanup;
		const dist = join(t.dir, 'browser');
		await mkdir(join(dist, 'assets'), { recursive: true });
		await writeFile(join(dist, 'index.html'), '<!doctype html><title>UI</title>');
		await writeFile(join(dist, 'ngsw-worker.js'), '// sw');
		await writeFile(join(dist, 'ngsw.json'), '{}');
		await writeFile(join(dist, 'main-AB12CD34.js'), 'console.log(1)');
		await writeFile(join(dist, 'assets', 'logo.svg'), '<svg/>');
		const app = createApp({ registry: new DeviceRegistry(t.dir), store: new JsonStore(join(t.dir, 'store')), webDist: dist, discover: () => {} });
		server = app.listen(0, '127.0.0.1');
		await new Promise((r) => server.once('listening', r));
		base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
	});
	afterAll(async () => {
		server.close();
		await cleanup();
	});

	it('serves index.html at / and as SPA fallback, never cached', async () => {
		for (const path of ['/', '/tank/al-1', '/settings']) {
			const r = await req(base, path);
			expect(r.status).toBe(200);
			expect(r.text).toContain('<title>UI</title>');
			expect(r.headers.get('cache-control')).toBe('no-cache');
		}
	});

	it('service worker files are no-cache, hashed bundles immutable', async () => {
		expect((await req(base, '/ngsw-worker.js')).headers.get('cache-control')).toBe('no-cache');
		expect((await req(base, '/ngsw.json')).headers.get('cache-control')).toBe('no-cache');
		expect((await req(base, '/main-AB12CD34.js')).headers.get('cache-control')).toContain('immutable');
		expect((await req(base, '/assets/logo.svg')).headers.get('cache-control')).toBe('public, max-age=3600');
	});

	it('missing files with an extension are 404, API paths are not swallowed', async () => {
		expect((await req(base, '/missing.js')).status).toBe(404);
		expect((await req(base, '/api/unknown')).json).toEqual({ error: 'not found' });
	});
});
