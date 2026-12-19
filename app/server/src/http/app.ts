import express, { type ErrorRequestHandler, type Express } from 'express';
import type { DeviceRegistry } from '../devices/registry';
import type { JsonStore } from '../store/store';
import { StoreError } from '../store/store';
import { logger } from '../log';
import { proxyRouter } from './proxy';
import { staticRouter } from './static';
import { storeRouter } from './store-routes';

const log = logger('http');

export interface AppDeps {
	registry: DeviceRegistry;
	store: JsonStore;
	webDist: string;
	/** Run an mDNS + UDP scan now (no-op when discovery is disabled). */
	discover(): void;
}

export function createApp({ registry, store, webDist, discover }: AppDeps): Express {
	const app = express();
	app.disable('x-powered-by');
	app.set('etag', 'weak');

	app.use('/api', (_req, res, next) => {
		res.setHeader('Cache-Control', 'no-store');
		next();
	});

	// ---- devices
	app.get('/api/devices', (_req, res) => {
		res.json(registry.list());
	});
	app.post('/api/devices', express.json({ limit: '16kb' }), async (req, res) => {
		const url = (req.body as { url?: unknown } | undefined)?.url;
		if (typeof url !== 'string' || !url.trim()) {
			res.status(400).json({ error: 'body must be {"url": "http://<device-ip>"}' });
			return;
		}
		try {
			res.status(201).json(await registry.add(url, 'manual'));
		} catch (err) {
			res.status(502).json({ error: `could not reach an AquaLight device at ${url}: ${(err as Error).message}` });
		}
	});
	app.delete('/api/devices/:id', (req, res) => {
		if (registry.remove(req.params.id)) res.json({ ok: true });
		else res.status(404).json({ error: 'unknown device' });
	});
	app.post('/api/discover', (_req, res) => {
		discover();
		void registry.checkAll();
		res.status(202).json({ ok: true });
	});
	// simulated front panel (sim devices only): forwards to the sim's POST /api/sim/button
	app.post('/api/devices/:id/sim/button', express.json({ limit: '4kb' }), async (req, res) => {
		const dev = registry.get(req.params.id);
		if (!dev || dev.source !== 'sim') {
			res.status(404).json({ error: 'unknown simulated device' });
			return;
		}
		try {
			const r = await fetch(`${dev.url}/api/sim/button`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(req.body ?? {}),
				signal: AbortSignal.timeout(5000),
			});
			res.status(r.status).type('json').send(await r.text());
		} catch (err) {
			res.status(502).json({ error: `device ${dev.name} unreachable: ${(err as Error).message}` });
		}
	});
	app.use(proxyRouter(registry));

	// ---- store
	app.use(storeRouter(store));

	// ---- unknown API paths
	app.all('/api/{*rest}', (_req, res) => {
		res.status(404).json({ error: 'not found' });
	});

	// ---- web UI
	app.use(staticRouter(webDist));

	const onError: ErrorRequestHandler = (err, req, res, _next) => {
		const e = err as Error & { status?: number; statusCode?: number; type?: string };
		const status = err instanceof StoreError ? err.status : (e.status ?? e.statusCode ?? 500);
		if (status >= 500) log.error(`${req.method} ${req.originalUrl} failed`, err);
		if (res.headersSent) return;
		res.status(status).json({ error: status >= 500 ? 'internal error' : e.message });
	};
	app.use(onError);
	return app;
}
