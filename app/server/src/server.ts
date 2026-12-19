/** Wires the local server together: registry, discovery, simulators, HTTP API, UI WebSocket. */
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import type { ServerConfig } from './config';
import { DeviceRegistry } from './devices/registry';
import { Discovery } from './discovery';
import { createApp } from './http/app';
import { UiSocket } from './http/ui-ws';
import { logger } from './log';
import { startSims, type SimDevice } from './sim';
import { JsonStore } from './store/store';

const log = logger('server');

export interface AquaServer {
	http: Server;
	registry: DeviceRegistry;
	sims: SimDevice[];
	store: JsonStore;
	/** Actual listening port (useful with port 0). */
	port: number;
	stop(): Promise<void>;
}

export async function startServer(cfg: ServerConfig): Promise<AquaServer> {
	const registry = new DeviceRegistry(cfg.home);
	await registry.load();
	const store = new JsonStore(join(cfg.home, 'store'));
	const discovery = cfg.discovery ? new Discovery(registry) : null;

	const app = createApp({ registry, store, webDist: cfg.webDist, discover: () => discovery?.scan() });
	const http = createServer(app);
	const ui = new UiSocket(http, registry);

	await new Promise<void>((resolve, reject) => {
		http.once('error', reject);
		http.listen(cfg.port, cfg.host, () => resolve());
	});
	const port = (http.address() as AddressInfo).port;
	log.info(`listening on http://${cfg.host}:${port} (data: ${cfg.home})`);

	const sims = await startSims(cfg.simDevices, cfg.simBasePort, cfg.home);
	for (const sim of sims) await registry.add(sim.url, 'sim', sim.info());
	registry.start();
	if (discovery) await discovery.start();

	let stopping: Promise<void> | null = null;
	const stop = () =>
		(stopping ??= (async () => {
			discovery?.stop();
			registry.stop();
			ui.close();
			http.closeAllConnections();
			await new Promise<void>((resolve) => http.close(() => resolve()));
			await Promise.all(sims.map((s) => s.stop()));
		})());

	return { http, registry, sims, store, port, stop };
}
