import express, { type ErrorRequestHandler, type Express } from 'express';
import { WakeError, type DeviceRegistry } from '../devices/registry';
import type { RadioRequest } from '@aqualight/shared';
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
	/** Public demo: no adding / removing devices, no scans (the server never connects to a visitor-given URL). */
	demo?: boolean;
}

export function createApp({ registry, store, webDist, discover, demo = false }: AppDeps): Express {
	const app = express();
	app.disable('x-powered-by');
	app.set('etag', 'weak');

	app.use('/api', (_req, res, next) => {
		res.setHeader('Cache-Control', 'no-store');
		next();
	});

	// ---- devices
	if (demo) {
		const blocked: express.RequestHandler = (_req, res) => {
			res.status(403).json({ error: 'disabled in the public demo' });
		};
		app.post('/api/devices', blocked);
		app.delete('/api/devices/:id', blocked);
		app.post('/api/discover', blocked);
	}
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
	// sim-only endpoints: front panel (POST /api/sim/button), rev F adapter voltage (POST /api/sim/vin)
	app.post('/api/devices/:id/sim/:op', express.json({ limit: '4kb' }), async (req, res) => {
		const dev = registry.get(req.params.id);
		if (req.params.op !== 'button' && req.params.op !== 'vin') {
			res.status(404).json({ error: 'not found' });
			return;
		}
		if (!dev || dev.source !== 'sim') {
			res.status(404).json({ error: 'unknown simulated device' });
			return;
		}
		try {
			const r = await fetch(`${dev.url}/api/sim/${req.params.op}`, {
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
	// wake a sleeping tank (BLE bridge) or forward {op, min} to its /api/radio (PROTOCOL.md "Local server API")
	app.post('/api/devices/:id/wake', express.json({ limit: '4kb', strict: false }), async (req, res) => {
		const b = (req.body ?? {}) as { op?: unknown; min?: unknown };
		if (typeof b !== 'object' || Array.isArray(b)) {
			res.status(400).json({ error: 'body must be {"op"?: "wake"|"hotspot"|"sleep", "min"?: 1..120}' });
			return;
		}
		const op = b.op ?? 'wake';
		if (op !== 'wake' && op !== 'hotspot' && op !== 'sleep') {
			res.status(400).json({ error: 'op: must be wake, hotspot or sleep' });
			return;
		}
		if (b.min !== undefined && !(typeof b.min === 'number' && Number.isFinite(b.min))) {
			res.status(400).json({ error: 'min: expected a number (minutes, clamped to 1..120)' });
			return;
		}
		const body: RadioRequest = b.min === undefined ? { op } : { op, min: Math.min(120, Math.max(1, Math.round(b.min as number))) };
		try {
			res.json(await registry.wake(req.params.id, body));
		} catch (err) {
			if (err instanceof WakeError) res.status(err.status).json(err.body);
			else throw err;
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
