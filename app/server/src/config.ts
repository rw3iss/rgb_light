import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface ServerConfig {
	/** HTTP + WS port of the local server. */
	port: number;
	/** Bind address. */
	host: string;
	/** Data directory (devices.json, store/, sim/). */
	home: string;
	/** Number of simulated brains to start (0 = none). */
	simDevices: number;
	/** First simulator port; sim n (0-based) listens on simBasePort + n. 0 = random free ports. */
	simBasePort: number;
	/** Enable mDNS + UDP discovery. */
	discovery: boolean;
	/** Built web UI folder (Angular browser output). */
	webDist: string;
}

const here = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_WEB_DIST = resolve(here, '../../web/dist/aqualight-web/browser');

function intEnv(name: string, def: number): number {
	const v = process.env[name];
	if (v === undefined || v === '') return def;
	const n = Number.parseInt(v, 10);
	return Number.isFinite(n) ? n : def;
}

export function loadConfig(): ServerConfig {
	return {
		port: intEnv('PORT', 8787),
		host: process.env.HOST || '0.0.0.0',
		home: resolve(process.env.AQUALIGHT_HOME || join(homedir(), '.aqualight')),
		simDevices: Math.max(0, Math.min(16, intEnv('SIM_DEVICES', 2))),
		simBasePort: intEnv('SIM_BASE_PORT', 8801),
		discovery: process.env.DISCOVERY !== '0',
		webDist: resolve(process.env.WEB_DIST || DEFAULT_WEB_DIST),
	};
}
