/**
 * Serves the built web UI (Angular browser output) with SPA fallback to index.html.
 * index.html and the Angular service-worker files are never cached; hashed bundles are immutable.
 * If the build is missing, answers with a short HTML note.
 */
import { existsSync } from 'node:fs';
import { basename, join } from 'node:path';
import express, { type NextFunction, type Request, type Response, type Router } from 'express';

const NO_CACHE = new Set(['index.html', 'ngsw-worker.js', 'ngsw.json', 'safety-worker.js', 'worker-basic.min.js', 'manifest.webmanifest']);
const HASHED = /[.-][A-Z0-9]{8,}\.(js|mjs|css|woff2?|ttf|svg|png|jpe?g|webp)$/i;

function cacheHeaders(res: Response, path: string): void {
	const name = basename(path);
	if (NO_CACHE.has(name)) res.setHeader('Cache-Control', 'no-cache');
	else if (HASHED.test(name)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
	else res.setHeader('Cache-Control', 'public, max-age=3600');
}

const MISSING_HTML = (dir: string) => `<!doctype html><meta charset="utf-8"><title>AquaLight</title>
<style>body{font:16px system-ui;margin:3rem auto;max-width:40rem;padding:0 1rem}code{background:#eee;padding:.1rem .3rem}</style>
<h1>AquaLight server is running</h1>
<p>The web UI is not built yet. Build it with <code>npm run build:web</code> in <code>app/</code>
(or start everything with <code>npm start</code>), then reload this page.</p>
<p>Expected build output: <code>${dir.replace(/[&<>]/g, '')}</code></p>
<p>The API is available at <a href="/api/devices">/api/devices</a>.</p>`;

export function staticRouter(webDist: string): Router {
	const router = express.Router();
	const serve = express.static(webDist, { index: false, setHeaders: cacheHeaders, fallthrough: true });
	const indexFile = join(webDist, 'index.html');

	router.use((req: Request, res: Response, next: NextFunction) => {
		if (req.method !== 'GET' && req.method !== 'HEAD') return next();
		if (req.path.startsWith('/api/') || req.path === '/api' || req.path === '/ws') return next();
		if (!existsSync(indexFile)) {
			res.status(200).setHeader('Cache-Control', 'no-store').type('html').send(MISSING_HTML(webDist));
			return;
		}
		serve(req, res, (err?: unknown) => {
			if (err) return next(err);
			// SPA fallback: unknown paths without a file extension get index.html
			if (/\.[a-z0-9]+$/i.test(req.path)) return next();
			res.setHeader('Cache-Control', 'no-cache');
			res.sendFile(indexFile);
		});
	});
	return router;
}
