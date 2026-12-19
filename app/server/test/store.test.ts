import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import type { Server } from 'node:http';
import { createApp } from '../src/http/app';
import { DeviceRegistry } from '../src/devices/registry';
import { JsonStore, isValidName } from '../src/store/store';
import { req, tempDir } from './helpers';

describe('isValidName', () => {
	it.each(['profiles', 'reef-48', 'a', 'Scene_1', 'v1.2', 'x'.repeat(64)])('accepts %s', (n) => expect(isValidName(n)).toBe(true));
	it.each(['', '.', '..', '../etc', 'a/b', 'a\\b', '.hidden', '-x', 'a b', 'a..b', 'x'.repeat(65), 'foo.tmp', 'ä', 'a\0b'])('rejects %j', (n) =>
		expect(isValidName(n)).toBe(false),
	);
});

describe('JsonStore', () => {
	let dir: string;
	let cleanup: () => Promise<void>;
	let store: JsonStore;
	beforeAll(async () => {
		({ dir, cleanup } = await tempDir());
		store = new JsonStore(dir);
	});
	afterAll(() => cleanup());

	it('puts, gets, lists and deletes', async () => {
		expect(await store.get('profiles', 'a')).toBeUndefined();
		expect(await store.list('profiles')).toEqual([]);
		await store.put('profiles', 'b', { n: 2 });
		await store.put('profiles', 'a', { n: 1 });
		await store.put('profiles', 'a', { n: 3 });
		expect(await store.get('profiles', 'a')).toEqual({ n: 3 });
		const list = await store.list('profiles');
		expect(list.map((e) => [e.key, e.value])).toEqual([
			['a', { n: 3 }],
			['b', { n: 2 }],
		]);
		expect(typeof list[0].updated).toBe('number');
		expect(await store.delete('profiles', 'a')).toBe(true);
		expect(await store.delete('profiles', 'a')).toBe(false);
		expect(await readdir(join(dir, 'profiles'))).toEqual(['b.json']); // no temp files left
	});

	it('rejects unsafe names', async () => {
		await expect(store.put('..', 'x', 1)).rejects.toMatchObject({ status: 400 });
		await expect(store.get('ok', '../../etc/passwd')).rejects.toMatchObject({ status: 400 });
		await expect(store.list('a/b')).rejects.toMatchObject({ status: 400 });
	});
});

describe('store HTTP API', () => {
	let base: string;
	let server: Server;
	let cleanup: () => Promise<void>;
	beforeAll(async () => {
		const t = await tempDir();
		cleanup = t.cleanup;
		const app: Express = createApp({ registry: new DeviceRegistry(t.dir), store: new JsonStore(join(t.dir, 'store')), webDist: join(t.dir, 'nope'), discover: () => {} });
		server = app.listen(0, '127.0.0.1');
		await new Promise((r) => server.once('listening', r));
		base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
	});
	afterAll(async () => {
		server.close();
		await cleanup();
	});

	it('round-trips JSON values', async () => {
		expect((await req(base, '/api/store/scenes/sunset')).status).toBe(404);
		const put = await req(base, '/api/store/scenes/sunset', { method: 'PUT', body: { name: 'Sunset', i: 0.6 } });
		expect(put.status).toBe(200);
		expect(put.json).toEqual({ name: 'Sunset', i: 0.6 });
		await req(base, '/api/store/scenes/night', { method: 'PUT', body: [1, 2, 3] });
		expect((await req(base, '/api/store/scenes/sunset')).json).toEqual({ name: 'Sunset', i: 0.6 });
		const list = await req(base, '/api/store/scenes');
		expect(list.json.map((e: { key: string }) => e.key)).toEqual(['night', 'sunset']);
		expect(list.json[0].value).toEqual([1, 2, 3]);
		expect((await req(base, '/api/store/empty')).json).toEqual([]);
		expect((await req(base, '/api/store/scenes/night', { method: 'DELETE' })).json).toEqual({ ok: true });
		expect((await req(base, '/api/store/scenes/night', { method: 'DELETE' })).status).toBe(404);
	});

	it('accepts JSON scalars', async () => {
		expect((await req(base, '/api/store/settings/theme', { method: 'PUT', body: 'dark' })).json).toBe('dark');
		expect((await req(base, '/api/store/settings/theme')).json).toBe('dark');
	});

	it('rejects invalid JSON and wrong content type', async () => {
		expect((await req(base, '/api/store/a/b', { method: 'PUT', raw: '{oops', headers: { 'content-type': 'application/json' } })).status).toBe(400);
		expect((await req(base, '/api/store/a/b', { method: 'PUT', raw: 'hi', headers: { 'content-type': 'text/plain' } })).status).toBe(415);
	});

	it.each([
		'/api/store/..%2F..%2Fetc/passwd',
		'/api/store/profiles/..%2F..%2Fdevices',
		'/api/store/.ssh/id_rsa',
		'/api/store/profiles/a%5Cb',
		'/api/store/profiles/a%00b',
	])('rejects traversal %s', async (path) => {
		const get = await req(base, path);
		expect(get.status).toBe(400);
		const put = await req(base, path, { method: 'PUT', body: { evil: true } });
		expect(put.status).toBe(400);
	});

	it('dot segments are normalized before routing and never reach the store', async () => {
		// WHATWG URL parsing resolves "..", "%2E%2E" before the request is sent
		const a = await req(base, '/api/store/profiles/%2E%2E');
		expect(a.status).toBe(404);
		const b = await req(base, '/api/store/../../devices');
		expect(b.headers.get('content-type')).toMatch(/text\/html/); // resolved to /devices -> web UI
	});
});
