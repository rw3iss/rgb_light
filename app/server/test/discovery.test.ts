import { describe, expect, it } from 'vitest';
import type { DeviceInfo } from '@aqualight/shared';
import { broadcastAddresses, createUdpResponder, parseProbeReply, UdpDiscovery, type UdpFound } from '../src/discovery/udp';
import { serviceToFound } from '../src/discovery/mdns';

const info: DeviceInfo = {
	id: 'al-3c71bf123456',
	name: 'Reef',
	model: 'aqualight-brain',
	fw: '1.0.0',
	hw: 'rev-a',
	protocol: 1,
	mac: '3c:71:bf:12:34:56',
	ip: '192.168.1.40',
	host: 'aqualight-123456',
	channels: 16,
	modules: [],
	ble: true,
	uptimeS: 5,
};

describe('parseProbeReply', () => {
	const from = { address: '192.168.1.99' };
	it('parses a DeviceInfo reply and uses info.ip', () => {
		expect(parseProbeReply(Buffer.from(JSON.stringify(info)), from)).toEqual({ info, url: 'http://192.168.1.40' });
	});
	it('falls back to the sender address when ip is missing or not IPv4', () => {
		expect(parseProbeReply(JSON.stringify({ ...info, ip: '' }), from)?.url).toBe('http://192.168.1.99');
		expect(parseProbeReply(JSON.stringify({ ...info, ip: '0.0.0.0' }), from)?.url).toBe('http://192.168.1.99');
		expect(parseProbeReply(JSON.stringify({ ...info, ip: 'evil.example/x' }), from)?.url).toBe('http://192.168.1.99');
	});
	it.each([
		['our own probe', 'AQUALIGHT?'],
		['garbage', 'hello'],
		['JSON without id', JSON.stringify({ name: 'x' })],
		['empty id', JSON.stringify({ ...info, id: '' })],
		['array', '[1,2]'],
		['null', 'null'],
	])('ignores %s', (_label, text) => {
		expect(parseProbeReply(Buffer.from(text), from)).toBeNull();
	});
});

describe('UDP probe / responder round trip', () => {
	it('a probe sent to a responder yields the device', async () => {
		const responder = await createUdpResponder(() => info, 0, '127.0.0.1');
		const found: UdpFound[] = [];
		const disc = new UdpDiscovery((f) => found.push(f), responder.port, () => ['127.0.0.1']);
		try {
			await disc.start();
			disc.probe();
			for (let i = 0; i < 50 && !found.length; i++) await new Promise((r) => setTimeout(r, 20));
			expect(found).toHaveLength(1);
			expect(found[0].info.id).toBe(info.id);
			expect(found[0].url).toBe('http://192.168.1.40');
		} finally {
			disc.stop();
			responder.close();
		}
	});

	it('broadcastAddresses includes the limited broadcast address', () => {
		expect(broadcastAddresses()).toContain('255.255.255.255');
	});
});

describe('mDNS service parsing', () => {
	it('prefers an IPv4 address and keeps non-80 ports', () => {
		expect(serviceToFound({ addresses: ['fe80::1', '192.168.1.40'], port: 80, name: 'AquaLight-123456', host: 'aqualight-123456.local', txt: { id: 'al-1', name: 'Reef' } })).toEqual({
			url: 'http://192.168.1.40',
			id: 'al-1',
			name: 'Reef',
		});
		expect(serviceToFound({ addresses: [], port: 8080, name: 'x', host: 'h', txt: {}, referer: { address: '10.0.0.5' } })).toEqual({ url: 'http://10.0.0.5:8080', id: null, name: 'x' });
		expect(serviceToFound({ addresses: ['fe80::1'], port: 80, name: 'x', host: 'h', txt: {} })).toBeNull();
	});
});
