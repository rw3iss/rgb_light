/**
 * BLE bridge: lets the local server see sleeping tanks (advertising scan: presence only, the advertisement
 * has no status) and wake them (one short GATT connection, `cmd` write {"type":"radio","op":"wake"}).
 * Implementations:
 * BlueZ over D-Bus (bluez.ts, Linux), simulators (sim.ts), and a combination of both (MultiBridge).
 */
import { EventEmitter } from 'node:events';
import type { RadioRequest } from '@aqualight/shared';
import type { CompactState } from './gatt';

export interface BleSeen {
	/** Advertised name AquaLight-XXXXXX (last 3 MAC bytes). */
	name: string;
	/** BLE address (or a sim pseudo-address). */
	address: string;
	rssi: number | null;
	/** Epoch ms of the last scan hit. */
	lastSeen: number;
}

export interface BleBridgeEvents {
	/** A device appeared (first time, or again after it was gone). */
	seen: [BleSeen];
}

export interface BleBridge extends EventEmitter<BleBridgeEvents> {
	readonly kind: string;
	/** True once started and scanning. */
	readonly enabled: boolean;
	/** Why the bridge is not enabled (shown in errors). */
	readonly reason: string;
	start(): Promise<void>;
	stop(): Promise<void>;
	/** Devices seen recently. */
	seen(): BleSeen[];
	/** True if this bridge can reach the device now. */
	has(name: string): boolean;
	/** Connect, write the radio command to `cmd`, disconnect. */
	wake(name: string, req?: RadioRequest): Promise<void>;
	/** Connect, read the compact `state` characteristic once, disconnect. */
	readCompactState(name: string): Promise<CompactState>;
}

/** Combines several bridges; commands go to the first one that has seen the device. */
export class MultiBridge extends EventEmitter<BleBridgeEvents> implements BleBridge {
	readonly kind: string;

	constructor(private bridges: BleBridge[]) {
		super();
		this.kind = bridges.map((b) => b.kind).join('+') || 'none';
		for (const b of bridges) b.on('seen', (s) => this.emit('seen', s));
	}

	get enabled(): boolean {
		return this.bridges.some((b) => b.enabled);
	}

	get reason(): string {
		return this.bridges.map((b) => `${b.kind}: ${b.enabled ? 'ok' : b.reason}`).join('; ') || 'no BLE bridge configured';
	}

	async start(): Promise<void> {
		await Promise.all(this.bridges.map((b) => b.start()));
	}

	async stop(): Promise<void> {
		await Promise.all(this.bridges.map((b) => b.stop()));
	}

	seen(): BleSeen[] {
		return this.bridges.flatMap((b) => b.seen());
	}

	has(name: string): boolean {
		return this.bridges.some((b) => b.enabled && b.has(name));
	}

	private pick(name: string): BleBridge {
		const b = this.bridges.find((x) => x.enabled && x.has(name));
		if (!b) throw new Error(`${name} not seen over Bluetooth (${this.reason})`);
		return b;
	}

	wake(name: string, req?: RadioRequest): Promise<void> {
		return this.pick(name).wake(name, req);
	}

	readCompactState(name: string): Promise<CompactState> {
		return this.pick(name).readCompactState(name);
	}
}
