/** mDNS browse for `_aqualight._tcp` (PROTOCOL.md: TXT id, name, fw, model, proto). */
import { Bonjour, type Browser, type Service } from 'bonjour-service';
import { logger } from '../log';

const log = logger('mdns');

export interface MdnsFound {
	url: string;
	id: string | null;
	name: string;
}

export function serviceToFound(svc: Pick<Service, 'addresses' | 'port' | 'name' | 'txt' | 'host'> & { referer?: { address: string } }): MdnsFound | null {
	const v4 = (svc.addresses ?? []).find((a) => /^\d+\.\d+\.\d+\.\d+$/.test(a));
	const addr = v4 ?? svc.referer?.address ?? null;
	if (!addr) return null;
	const port = svc.port && svc.port !== 80 ? `:${svc.port}` : '';
	const txt = (svc.txt ?? {}) as Record<string, unknown>;
	return { url: `http://${addr}${port}`, id: typeof txt.id === 'string' ? txt.id : null, name: typeof txt.name === 'string' ? txt.name : svc.name };
}

export class MdnsDiscovery {
	private bonjour: Bonjour | null = null;
	private browser: Browser | null = null;

	constructor(private onFound: (found: MdnsFound) => void) {}

	start(): void {
		if (this.bonjour) return;
		try {
			this.bonjour = new Bonjour({}, (err: Error) => log.warn(`mDNS error: ${err.message}`));
			this.browser = this.bonjour.find({ type: 'aqualight', protocol: 'tcp' });
			const onUp = (svc: Service) => {
				const found = serviceToFound(svc);
				if (found) this.onFound(found);
			};
			this.browser.on('up', onUp);
			this.browser.on('srv-update', onUp);
		} catch (err) {
			log.warn(`mDNS unavailable: ${(err as Error).message}`);
			this.stop();
		}
	}

	/** Send the query again (services already known are re-reported via onFound). */
	scan(): void {
		if (!this.browser) return;
		this.browser.update();
		for (const svc of this.browser.services) {
			const found = serviceToFound(svc);
			if (found) this.onFound(found);
		}
	}

	stop(): void {
		this.browser?.stop();
		this.bonjour?.destroy();
		this.browser = null;
		this.bonjour = null;
	}
}
