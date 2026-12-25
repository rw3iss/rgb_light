/** Wires the local server together: registry, discovery, simulators, HTTP API, UI WebSocket. */
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { BluezBridge } from './ble/bluez';
import { MultiBridge, type BleBridge } from './ble/bridge';
import { SimBleBridge } from './ble/sim';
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
	/** BLE bridge (null when cfg.ble is 'off'). */
	ble: BleBridge | null;
	/** Actual listening port (useful with port 0). */
	port: number;
	stop(): Promise<void>;
}

export async function startServer(cfg: ServerConfig): Promise<AquaServer> {
	const registry = new DeviceRegistry(cfg.home, cfg.registry);
	await registry.load();
	const store = new JsonStore(join(cfg.home, 'store'));
	const discovery = cfg.discovery ? new Discovery(registry) : null;

	const app = createApp({ registry, store, webDist: cfg.webDist, discover: () => discovery?.scan(), demo: cfg.demo });
	const http = createServer(app);
	const ui = new UiSocket(http, registry);

	await new Promise<void>((resolve, reject) => {
		http.once('error', reject);
		http.listen(cfg.port, cfg.host, () => resolve());
	});
	const port = (http.address() as AddressInfo).port;
	log.info(`listening on http://${cfg.host}:${port} (data: ${cfg.home})`);

	const sims = await startSims(cfg.simDevices, cfg.simBasePort, cfg.home, { mode: cfg.simRadio, awakeMs: cfg.simAwakeMs, vin: cfg.simVin });
	for (const sim of sims) await registry.add(sim.url, 'sim', sim.info());

	const ble = cfg.ble === 'on' || cfg.ble === 'sim' ? new MultiBridge([...(sims.length ? [new SimBleBridge(sims)] : []), ...(cfg.ble === 'on' ? [new BluezBridge()] : [])]) : null;
	registry.attachBridge(ble);
	await ble?.start();
	registry.start();
	if (discovery) await discovery.start();

	let stopping: Promise<void> | null = null;
	const stop = () =>
		(stopping ??= (async () => {
			discovery?.stop();
			registry.stop();
			await ble?.stop();
			ui.close();
			http.closeAllConnections();
			await new Promise<void>((resolve) => http.close(() => resolve()));
			await Promise.all(sims.map((s) => s.stop()));
		})());

	return { http, registry, sims, store, ble, port, stop };
}
