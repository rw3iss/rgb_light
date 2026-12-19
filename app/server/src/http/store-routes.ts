import express, { type Router } from 'express';
import { JsonStore, StoreError } from '../store/store';

/** GET/PUT/DELETE /api/store/:collection/:key, GET /api/store/:collection */
export function storeRouter(store: JsonStore): Router {
	const router = express.Router();
	const json = express.json({ limit: '2mb', strict: false });

	router.get('/api/store/:collection', async (req, res) => {
		res.json(await store.list(req.params.collection));
	});
	router.get('/api/store/:collection/:key', async (req, res) => {
		const value = await store.get(req.params.collection, req.params.key);
		if (value === undefined) res.status(404).json({ error: 'not found' });
		else res.json(value);
	});
	router.put('/api/store/:collection/:key', json, async (req, res) => {
		if (!req.is('application/json')) throw new StoreError(415, 'expected Content-Type: application/json');
		res.json(await store.put(req.params.collection, req.params.key, req.body as unknown));
	});
	router.delete('/api/store/:collection/:key', async (req, res) => {
		const existed = await store.delete(req.params.collection, req.params.key);
		if (!existed) res.status(404).json({ error: 'not found' });
		else res.json({ ok: true });
	});
	return router;
}
