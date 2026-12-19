/**
 * UDP discovery (PROTOCOL.md): send "AQUALIGHT?" to port 41234 (broadcast); each brain answers
 * the sender with its DeviceInfo JSON.
 */
import { createSocket, type RemoteInfo, type Socket } from 'node:dgram';
import { networkInterfaces } from 'node:os';
import { UDP_DISCOVERY_PORT, UDP_DISCOVERY_PROBE, type DeviceInfo } from '@aqualight/shared';
import { isDeviceInfo } from '../devices/registry';
import { logger } from '../log';

const log = logger('udp');

export interface UdpFound {
	info: DeviceInfo;
	/** Base URL to reach the device API. */
	url: string;
}

/**
 * Parse a reply to the discovery probe. Returns null for anything that is not a DeviceInfo
 * (including our own probe echoed back). URL host = info.ip when it is an IPv4 address, else the sender.
 */
export function parseProbeReply(msg: Buffer | string, from: Pick<RemoteInfo, 'address'>): UdpFound | null {
	const text = typeof msg === 'string' ? msg : msg.toString('utf8');
	if (text.trim() === UDP_DISCOVERY_PROBE || text.length > 16384) return null;
	let data: unknown;
	try {
		data = JSON.parse(text);
	} catch {
		return null;
	}
	if (!isDeviceInfo(data)) return null;
	const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
	const ip = typeof data.ip === 'string' && ipv4.test(data.ip) && data.ip !== '0.0.0.0' ? data.ip : from.address;
	return { info: data, url: `http://${ip}` };
}

/** Directed broadcast address of every non-internal IPv4 interface, plus 255.255.255.255. */
export function broadcastAddresses(): string[] {
	const out = new Set<string>(['255.255.255.255']);
	for (const list of Object.values(networkInterfaces())) {
		for (const a of list ?? []) {
			if (a.family !== 'IPv4' || a.internal) continue;
			const ip = a.address.split('.').map(Number);
			const mask = a.netmask.split('.').map(Number);
			out.add(ip.map((o, i) => (o & mask[i]) | (~mask[i] & 255)).join('.'));
		}
	}
	return [...out];
}

/** Sends discovery probes and reports valid replies. */
export class UdpDiscovery {
	private sock: Socket | null = null;

	constructor(
		private onFound: (found: UdpFound) => void,
		private port = UDP_DISCOVERY_PORT,
		private targets: () => string[] = broadcastAddresses,
	) {}

	async start(): Promise<void> {
		if (this.sock) return;
		const sock = createSocket({ type: 'udp4', reuseAddr: true });
		sock.on('message', (msg, rinfo) => {
			const found = parseProbeReply(msg, rinfo);
			if (found) this.onFound(found);
		});
		sock.on('error', (err) => log.warn(`socket error: ${err.message}`));
		await new Promise<void>((resolve) => sock.bind(0, () => resolve()));
		sock.setBroadcast(true);
		this.sock = sock;
	}

	probe(): void {
		const sock = this.sock;
		if (!sock) return;
		const msg = Buffer.from(UDP_DISCOVERY_PROBE);
		for (const addr of this.targets()) {
			sock.send(msg, this.port, addr, (err) => {
				if (err && addr !== '255.255.255.255') log.warn(`probe to ${addr} failed: ${err.message}`);
			});
		}
	}

	stop(): void {
		this.sock?.close();
		this.sock = null;
	}
}

/**
 * Device-side responder (what the firmware does): answers "AQUALIGHT?" with DeviceInfo JSON.
 * Used by tests; port 0 = random free port.
 */
export async function createUdpResponder(getInfo: () => DeviceInfo, port = UDP_DISCOVERY_PORT, host = '0.0.0.0'): Promise<{ port: number; close(): void }> {
	const sock = createSocket({ type: 'udp4', reuseAddr: true });
	sock.on('message', (msg, rinfo) => {
		if (msg.toString('utf8').trim() !== UDP_DISCOVERY_PROBE) return;
		sock.send(Buffer.from(JSON.stringify(getInfo())), rinfo.port, rinfo.address);
	});
	await new Promise<void>((resolve, reject) => {
		sock.once('error', reject);
		sock.bind(port, host, () => resolve());
	});
	return { port: sock.address().port, close: () => sock.close() };
}
