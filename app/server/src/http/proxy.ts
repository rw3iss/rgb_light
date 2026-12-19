/** ANY /api/devices/:id/api/* -> forward method, query and body to the device (5 s timeout). */
import express, { type Request, type Response, type Router } from 'express';
import type { DeviceRegistry } from '../devices/registry';

const TIMEOUT_MS = 5000;
const FORWARD_REQ_HEADERS = ['content-type', 'accept'];
const FORWARD_RES_HEADERS = ['content-type', 'cache-control'];

export function proxyRouter(registry: DeviceRegistry): Router {
	const router = express.Router();
	router.all('/api/devices/:id/api/{*path}', express.raw({ type: () => true, limit: '64kb' }), async (req: Request, res: Response) => {
		const id = String(req.params.id);
		const dev = registry.get(id);
		if (!dev) {
			res.status(404).json({ error: `unknown device: ${id}` });
			return;
		}
		if (!dev.online) {
			res.status(502).json({ error: `device offline: ${dev.name}` });
			return;
		}
		const raw = req.params.path as unknown;
		const parts = Array.isArray(raw) ? raw.map(String) : raw ? [String(raw)] : [];
		const query = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
		const target = `${dev.url}/api/${parts.map(encodeURIComponent).join('/')}${query}`;
		const headers: Record<string, string> = {};
		for (const h of FORWARD_REQ_HEADERS) {
			const v = req.headers[h];
			if (typeof v === 'string') headers[h] = v;
		}
		const hasBody = !['GET', 'HEAD'].includes(req.method) && Buffer.isBuffer(req.body) && req.body.length > 0;
		try {
			const upstream = await fetch(target, {
				method: req.method,
				headers,
				body: hasBody ? new Uint8Array(req.body as Buffer) : undefined,
				signal: AbortSignal.timeout(TIMEOUT_MS),
			});
			res.status(upstream.status);
			for (const h of FORWARD_RES_HEADERS) {
				const v = upstream.headers.get(h);
				if (v) res.setHeader(h, v);
			}
			res.send(Buffer.from(await upstream.arrayBuffer()));
		} catch (err) {
			const e = err as Error;
			const reason = e.name === 'TimeoutError' ? `timed out after ${TIMEOUT_MS} ms` : e.message;
			res.status(502).json({ error: `device ${dev.name} unreachable: ${reason}` });
		}
	});
	return router;
}
