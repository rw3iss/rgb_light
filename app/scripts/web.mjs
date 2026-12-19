#!/usr/bin/env node
/**
 * Web UI helper (app/web is a standalone npm project with its own lockfile).
 *   node scripts/web.mjs build   -> install deps if needed, ng build
 *   node scripts/web.mjs serve   -> install deps if needed, ng serve (proxies /api + /ws to :8787)
 *   node scripts/web.mjs stale   -> exit 0 if the build is missing or older than the sources, else 1
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');
export const webDir = join(appDir, 'web');
export const distIndex = join(webDir, 'dist', 'aqualight-web', 'browser', 'index.html');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function newestMtime(path) {
	if (!existsSync(path)) return 0;
	const st = statSync(path);
	if (!st.isDirectory()) return st.mtimeMs;
	let max = 0;
	for (const e of readdirSync(path, { withFileTypes: true })) {
		if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
		max = Math.max(max, newestMtime(join(path, e.name)));
	}
	return max;
}

/** True when app/web exists and its build output is missing or older than any source file. */
export function webIsStale() {
	if (!existsSync(join(webDir, 'package.json'))) return false;
	if (!existsSync(distIndex)) return true;
	const built = statSync(distIndex).mtimeMs;
	const sources = ['src', 'public', 'angular.json', 'package.json', 'ngsw-config.json', 'tsconfig.json', 'tsconfig.app.json'].map((p) => join(webDir, p));
	sources.push(join(appDir, 'shared', 'src'));
	return sources.some((p) => newestMtime(p) > built);
}

function run(args) {
	const r = spawnSync(npm, args, { cwd: webDir, stdio: 'inherit' });
	return r.status ?? 1;
}

export function ensureWebDeps() {
	if (existsSync(join(webDir, 'node_modules'))) return 0;
	console.log('[web] installing web dependencies...');
	return run(['install']);
}

export function buildWeb() {
	if (!existsSync(join(webDir, 'package.json'))) {
		console.warn('[web] app/web not found; skipping the web build');
		return 0;
	}
	const code = ensureWebDeps();
	if (code) return code;
	console.log('[web] building the web UI...');
	return run(['run', 'build']);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const cmd = process.argv[2];
	if (cmd === 'build') process.exit(buildWeb());
	else if (cmd === 'stale') process.exit(webIsStale() ? 0 : 1);
	else if (cmd === 'serve') {
		const code = ensureWebDeps();
		if (code) process.exit(code);
		process.exit(run(['start']));
	} else {
		console.error('usage: node scripts/web.mjs build|serve|stale');
		process.exit(2);
	}
}
