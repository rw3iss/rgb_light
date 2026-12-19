#!/usr/bin/env node
/**
 * npm start: build the web UI if it is missing or out of date, then run the local server
 * (which serves the UI on http://localhost:8787). Opens nothing.
 */
import { spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildWeb, webIsStale } from './web.mjs';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');

if (webIsStale()) {
	const code = buildWeb();
	if (code) console.warn(`[start] web build failed (exit ${code}); starting the server anyway`);
}

const child = spawn(process.execPath, ['--import', 'tsx', join(appDir, 'server', 'src', 'main.ts')], { cwd: appDir, stdio: 'inherit' });
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 0 : 1)));
