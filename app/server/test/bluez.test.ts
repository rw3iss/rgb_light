import { describe, expect, it } from 'vitest';
import { BluezBridge, type NodeBle } from '../src/ble/bluez';
import { BLE_CMD_UUID } from '../src/ble/gatt';
import { sleep } from './helpers';

/** Fake node-ble: a BlueZ cache that only fills while discovering (like a real active scan). */
function fakeBle() {
	const log: string[] = [];
	const writes: string[] = [];
	const tanks = new Map([['AA:BB:CC:00:00:01', 'AquaLight-000001']]);
	const other = new Map([['11:22:33:44:55:66', 'Speaker']]);
	const cache = new Set<string>();
	let discovering = false;
	const dev = (addr: string) => ({
		getName: async () => tanks.get(addr) ?? other.get(addr) ?? '',
		getRSSI: async () => -50,
		isPaired: async () => false,
		connect: async () => void log.push(`connect ${addr}`),
		disconnect: async () => void log.push(`disconnect ${addr}`),
		gatt: async () => ({
			getPrimaryService: async () => ({
				getCharacteristic: async (uuid: string) => ({
					writeValue: async (b: Buffer) => void writes.push(`${uuid === BLE_CMD_UUID ? 'cmd' : uuid} ${b.toString()}`),
					readValue: async () => Buffer.from('{}'),
				}),
			}),
		}),
	});
	const adapter = {
		adapter: 'hci0',
		helper: { callMethod: async (m: string, path: string) => void (log.push(`${m} ${path}`), cache.clear()) },
		isPowered: async () => true,
		isDiscovering: async () => discovering,
		startDiscovery: async () => {
			discovering = true;
			log.push('start');
			for (const a of [...tanks.keys(), ...other.keys()]) cache.add(a);
		},
		stopDiscovery: async () => {
			discovering = false;
			log.push('stop');
		},
		devices: async () => [...cache],
		getDevice: async (a: string) => dev(a),
	};
	const mod: NodeBle = { createBluetooth: () => ({ bluetooth: { defaultAdapter: async () => adapter }, destroy: () => undefined }) as never };
	return { mod, log, writes, cache, isDiscovering: () => discovering };
}

describe('BlueZ bridge (fake node-ble)', () => {
	it('scans in bursts, not continuously', async () => {
		const f = fakeBle();
		const b = new BluezBridge({ load: async () => f.mod, scanBurstMs: 150, scanPeriodMs: 400, pollMs: 50 });
		await b.start();
		expect(b.enabled).toBe(true);
		await sleep(100);
		expect(f.isDiscovering()).toBe(true);
		expect(b.has('AquaLight-000001')).toBe(true);
		expect(b.has('Speaker')).toBe(false);
		await sleep(150);
		expect(f.isDiscovering()).toBe(false); // burst over
		expect(b.seen().map((s) => s.name)).toEqual(['AquaLight-000001']); // still seen (2 min window)
		await sleep(300);
		await b.stop();
		expect(f.log.filter((l) => l === 'start').length).toBe(2);
		expect(f.isDiscovering()).toBe(false);
	});

	it('scans on demand before a wake when the tank left the BlueZ cache, then forgets it again', async () => {
		const f = fakeBle();
		const b = new BluezBridge({ load: async () => f.mod, scanBurstMs: 100, scanPeriodMs: 60_000, pollMs: 30, scanForMs: 2000 });
		await b.start();
		await sleep(200);
		expect(f.isDiscovering()).toBe(false);
		f.cache.clear(); // BlueZ dropped it after the burst
		f.log.length = 0;
		await b.wake('AquaLight-000001', { op: 'wake', min: 5 });
		expect(f.log[0]).toBe('start');
		expect(f.log).toContain('connect AA:BB:CC:00:00:01');
		expect(f.log).toContain('RemoveDevice /org/bluez/hci0/dev_AA_BB_CC_00_00_01');
		expect(f.writes).toEqual(['cmd {"type":"radio","op":"wake","min":5}']);
		expect(f.isDiscovering()).toBe(false);
		await b.stop();
	});

	it('fails soft when node-ble is missing', async () => {
		const b = new BluezBridge({ load: () => Promise.reject(new Error('nope')) });
		await b.start();
		expect(b.enabled).toBe(false);
		expect(b.reason).toMatch(/node-ble/);
		await b.stop();
	});
});
