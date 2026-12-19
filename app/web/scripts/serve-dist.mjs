// Serve the production build (dist/aqualight-web/browser) with SPA fallback, for local checks.
// Usage: node scripts/serve-dist.mjs [port]   (the real deployment is served by app/server)
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../dist/aqualight-web/browser/', import.meta.url));
const port = Number(process.argv[2] ?? 4300);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' };

createServer(async (req, res) => {
	const path = normalize(decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
	let file = join(root, path);
	try {
		if (!(await stat(file)).isFile()) throw new Error('dir');
	} catch {
		if (path.startsWith('/api') || path === '/ws') {
			res.writeHead(502, { 'Content-Type': 'application/json' }).end('{"error":"no server"}');
			return;
		}
		file = join(root, 'index.html');
	}
	res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
	res.end(await readFile(file));
}).listen(port, () => console.log(`AquaLight web (dist) on http://localhost:${port}`));
