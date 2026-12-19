/**
 * ANY /api/devices/:id/api/* -> forward method, query and body to the device (5 s timeout).
 * An asleep device (radio policy, see registry.ts) is woken first through the BLE bridge (up to 20 s);
 * if that is not possible the answer is 503 {"error":"asleep","detail":"..."}.
 */
import express, { type Request, type Response, type Router } from 'express';
import { WakeError, sleepsWifi, type DeviceRegistry } from '../devices/registry';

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
		const wake = async (): Promise<boolean> => {
			try {
				await registry.wake(id);
				return true;
			} catch (err) {
				if (err instanceof WakeError) res.status(err.status).json(err.body);
				else res.status(502).json({ error: `device ${dev.name} unreachable: ${(err as Error).message}` });
				return false;
			}
		};
		if (!dev.online) {
			if (!dev.asleep) {
				res.status(502).json({ error: `device offline: ${dev.name}` });
				return;
			}
			if (!(await wake())) return;
		}
		const raw = req.params.path as unknown;
		const parts = Array.isArray(raw) ? raw.map(String) : raw ? [String(raw)] : [];
		const query = req.originalUrl.includes('?') ? req.originalUrl.slice(req.originalUrl.indexOf('?')) : '';
		const path = `/api/${parts.map(encodeURIComponent).join('/')}${query}`;
		const headers: Record<string, string> = {};
		for (const h of FORWARD_REQ_HEADERS) {
			const v = req.headers[h];
			if (typeof v === 'string') headers[h] = v;
		}
		const hasBody = !['GET', 'HEAD'].includes(req.method) && Buffer.isBuffer(req.body) && req.body.length > 0;
		for (let attempt = 0; ; attempt++) {
			const cur = registry.get(id) ?? dev;
			try {
				const upstream = await fetch(`${cur.url}${path}`, {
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
				if (!(req.method === 'GET' && (path.startsWith('/api/info') || path.startsWith('/api/state')))) registry.touched(id);
				return;
			} catch (err) {
				// Wi-Fi went to sleep before the registry noticed: confirm, wake, retry once
				if (attempt === 0 && sleepsWifi(cur) && !(await registry.check(id)) && registry.get(id)?.asleep) {
					if (!(await wake())) return;
					continue;
				}
				const e = err as Error;
				const reason = e.name === 'TimeoutError' ? `timed out after ${TIMEOUT_MS} ms` : e.message;
				res.status(502).json({ error: `device ${cur.name} unreachable: ${reason}` });
				return;
			}
		}
	});
	return router;
}
