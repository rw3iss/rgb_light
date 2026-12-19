import type { DeviceRegistry } from '../devices/registry';
import { logger } from '../log';
import { MdnsDiscovery } from './mdns';
import { UdpDiscovery } from './udp';

const UDP_INTERVAL_MS = 30_000;
const log = logger('discovery');

/** mDNS browse + periodic UDP broadcast probe; results go into the registry. */
export class Discovery {
	private mdns: MdnsDiscovery;
	private udp: UdpDiscovery;
	private timer: NodeJS.Timeout | null = null;
	private pending = new Set<string>();

	constructor(private registry: DeviceRegistry) {
		this.mdns = new MdnsDiscovery((f) => this.consider(f.url, 'mdns', f.id));
		this.udp = new UdpDiscovery((f) => {
			const known = this.registry.get(f.info.id);
			if (known?.online && known.url === f.url) return;
			void this.registry.add(f.url, 'udp', f.info).catch(() => undefined);
		});
	}

	async start(): Promise<void> {
		this.mdns.start();
		try {
			await this.udp.start();
		} catch (err) {
			log.warn(`UDP discovery unavailable: ${(err as Error).message}`);
		}
		this.udp.probe();
		this.timer = setInterval(() => this.udp.probe(), UDP_INTERVAL_MS);
	}

	/** Run an mDNS query + UDP probe now. */
	scan(): void {
		this.mdns.scan();
		this.udp.probe();
	}

	stop(): void {
		if (this.timer) clearInterval(this.timer);
		this.timer = null;
		this.mdns.stop();
		this.udp.stop();
	}

	private consider(url: string, source: 'mdns' | 'udp', id: string | null): void {
		if (id) {
			const known = this.registry.get(id);
			if (known?.online && known.url === url) return;
		}
		if (this.pending.has(url)) return;
		this.pending.add(url);
		this.registry
			.add(url, source)
			.catch((err: Error) => log.warn(`${source} result ${url} not reachable: ${err.message}`))
			.finally(() => this.pending.delete(url));
	}
}
