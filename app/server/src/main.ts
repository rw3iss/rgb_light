/** AquaLight local server entry point. See README.md for environment variables. */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig } from './config';
import { logger } from './log';
import { startServer } from './server';

const log = logger('main');
const cfg = loadConfig();

if (!existsSync(join(cfg.webDist, 'index.html'))) log.warn(`web UI not built (${cfg.webDist}); serving a placeholder page`);

const server = await startServer(cfg).catch((err: NodeJS.ErrnoException) => {
	log.error(err.code === 'EADDRINUSE' ? `port ${cfg.port} is in use (set PORT)` : 'startup failed', err);
	process.exit(1);
});

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
	if (shuttingDown) return;
	shuttingDown = true;
	log.info(`${signal}: shutting down`);
	const force = setTimeout(() => {
		log.warn('forced exit after 5 s');
		process.exit(1);
	}, 5000);
	force.unref();
	try {
		await server.stop();
	} catch (err) {
		log.error('error during shutdown', err);
	}
	log.info('bye');
	process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
