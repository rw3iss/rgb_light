/** BLE bridge backed by the in-process simulators: a sim "advertises" while SimDevice.bleAdvertising(); commands go straight to the sim. */
import { EventEmitter } from 'node:events';
import type { RadioRequest } from '@aqualight/shared';
import type { SimDevice } from '../sim/sim-device';
import type { CompactState } from './gatt';
import type { BleBridge, BleBridgeEvents, BleSeen } from './bridge';

/** Not seen for this long = gone (like BlueZ dropping a temporary device). */
const GONE_MS = 30_000;

export interface SimBridgeOptions {
	/** Scan period (ms). */
	pollMs?: number;
	/** Simulated connection time (ms) before a command lands. */
	connectMs?: number;
}

export class SimBleBridge extends EventEmitter<BleBridgeEvents> implements BleBridge {
	readonly kind = 'sim';
	private started = false;
	private timer: NodeJS.Timeout | null = null;
	private found = new Map<string, BleSeen>();
	private pollMs: number;
	private connectMs: number;

	constructor(
		private sims: SimDevice[],
		opts: SimBridgeOptions = {},
	) {
		super();
		this.pollMs = opts.pollMs ?? 500;
		this.connectMs = opts.connectMs ?? 50;
	}

	get enabled(): boolean {
		return this.started;
	}

	get reason(): string {
		return this.started ? 'ok' : 'not started';
	}

	async start(): Promise<void> {
		if (this.started) return;
		this.started = true;
		this.scan();
		this.timer = setInterval(() => this.scan(), this.pollMs);
	}

	async stop(): Promise<void> {
		this.started = false;
		if (this.timer) clearInterval(this.timer);
		this.timer = null;
	}

	/** One scan pass (also called by tests to skip the wait). */
	scan(): void {
		const now = Date.now();
		for (const sim of this.sims) {
			if (!sim.bleAdvertising()) continue;
			const prev = this.found.get(sim.bleName);
			const seen: BleSeen = { name: sim.bleName, address: `sim:${sim.id}`, rssi: -60, lastSeen: now };
			this.found.set(sim.bleName, seen);
			if (!prev || now - prev.lastSeen > GONE_MS) this.emit('seen', { ...seen });
		}
	}

	seen(): BleSeen[] {
		const cutoff = Date.now() - 120_000;
		return [...this.found.values()].filter((s) => s.lastSeen >= cutoff).map((s) => ({ ...s }));
	}

	has(name: string): boolean {
		return !!this.simFor(name)?.bleAdvertising();
	}

	private simFor(name: string): SimDevice | undefined {
		return this.sims.find((s) => s.bleName === name);
	}

	private async connect(name: string): Promise<SimDevice> {
		const sim = this.simFor(name);
		if (!this.started || !sim) throw new Error(`${name} not found`);
		await new Promise((r) => setTimeout(r, this.connectMs));
		if (!sim.bleAdvertising()) throw new Error(`${name} is not connectable (BLE off)`);
		return sim;
	}

	async wake(name: string, req: RadioRequest = { op: 'wake' }): Promise<void> {
		(await this.connect(name)).bleCommand({ type: 'radio', ...req });
		this.scan();
	}

	async readCompactState(name: string): Promise<CompactState> {
		return (await this.connect(name)).compactState();
	}
}

