/**
 * Live state link to one device: WebSocket ws://<device>/ws with reconnect + exponential backoff.
 * Sends the wanted `subscribe` {hz, awake} on connect and whenever it changes (view policy, see view.ts).
 * While the socket is down it polls GET /api/state at 2 Hz so the UI keeps updating — except for
 * devices whose Wi-Fi sleeps by policy (`pollWhenDown` false): then it reports `down` and the registry
 * decides (asleep / offline) instead of hammering an unreachable tank.
 */
import { WebSocket } from 'ws';
import type { DeviceInfo, DeviceState, ServerMsg } from '@aqualight/shared';
import { fetchJson } from '../util/http';
import type { Subscription } from './view';

const POLL_MS = 500;
const BACKOFF_MIN_MS = 1000;
const BACKOFF_MAX_MS = 30000;

export interface LiveHandlers {
	state(data: DeviceState): void;
	event?(msg: Extract<ServerMsg, { type: 'event' }>): void;
	info?(data: DeviceInfo): void;
	/** The socket closed (not called on stop()). */
	down?(): void;
	/** Poll GET /api/state while the socket is down (default true). */
	pollWhenDown?(): boolean;
}

export class LiveLink {
	private ws: WebSocket | null = null;
	private open = false;
	private stopped = true;
	private backoff = BACKOFF_MIN_MS;
	private reconnectTimer: NodeJS.Timeout | null = null;
	private pollTimer: NodeJS.Timeout | null = null;
	private polling = false;
	private wanted: Subscription | null = null;
	private sent: string | null = null;

	constructor(
		private baseUrl: string,
		private handlers: LiveHandlers,
	) {}

	get mode(): 'ws' | 'poll' | 'idle' | 'stopped' {
		return this.stopped ? 'stopped' : this.open ? 'ws' : this.pollTimer ? 'poll' : 'idle';
	}

	/** The subscription last sent on the open socket (null = none sent, device default rate). */
	get subscription(): Subscription | null {
		return this.sent ? (JSON.parse(this.sent) as Subscription) : null;
	}

	/** Set the wanted subscription; null = send nothing (old firmware keeps its default rate). */
	subscribe(sub: Subscription | null): void {
		this.wanted = sub;
		this.sendSubscription();
	}

	start(): void {
		if (!this.stopped) return;
		this.stopped = false;
		this.connect();
	}

	stop(): void {
		this.stopped = true;
		this.open = false;
		this.sent = null;
		if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
		this.reconnectTimer = null;
		this.stopPolling();
		const ws = this.ws;
		this.ws = null;
		if (ws) {
			ws.removeAllListeners();
			ws.on('error', () => undefined);
			ws.terminate();
		}
	}

	private sendSubscription(): void {
		if (!this.open || !this.ws || !this.wanted) return;
		const msg = JSON.stringify({ hz: this.wanted.hz, awake: this.wanted.awake });
		if (msg === this.sent) return;
		this.sent = msg;
		this.ws.send(JSON.stringify({ type: 'subscribe', ...this.wanted }));
	}

	private connect(): void {
		if (this.stopped) return;
		const ws = new WebSocket(`${this.baseUrl.replace(/^http/, 'ws')}/ws`, { handshakeTimeout: 5000 });
		this.ws = ws;
		ws.on('open', () => {
			this.open = true;
			this.sent = null;
			this.backoff = BACKOFF_MIN_MS;
			this.stopPolling();
			ws.send(JSON.stringify({ type: 'hello', client: 'aqualight-server' }));
			this.sendSubscription();
		});
		ws.on('message', (raw) => {
			let msg: ServerMsg;
			try {
				msg = JSON.parse(raw.toString()) as ServerMsg;
			} catch {
				return;
			}
			if (msg.type === 'state' && msg.data) this.handlers.state(msg.data);
			else if (msg.type === 'event') this.handlers.event?.(msg);
			else if (msg.type === 'info' && msg.data) this.handlers.info?.(msg.data);
		});
		ws.on('error', () => undefined); // 'close' follows
		ws.on('close', () => {
			if (this.ws !== ws) return;
			this.open = false;
			this.sent = null;
			this.ws = null;
			if (this.stopped) return;
			if (this.handlers.pollWhenDown?.() ?? true) this.startPolling();
			this.reconnectTimer = setTimeout(() => this.connect(), this.backoff);
			this.backoff = Math.min(BACKOFF_MAX_MS, this.backoff * 2);
			this.handlers.down?.();
		});
	}

	private startPolling(): void {
		if (this.pollTimer) return;
		this.pollTimer = setInterval(() => void this.poll(), POLL_MS);
	}

	private stopPolling(): void {
		if (this.pollTimer) clearInterval(this.pollTimer);
		this.pollTimer = null;
	}

	private async poll(): Promise<void> {
		if (this.polling || this.stopped || this.open) return;
		this.polling = true;
		try {
			this.handlers.state(await fetchJson<DeviceState>(`${this.baseUrl}/api/state`, { timeoutMs: 2000 }));
		} catch {
			// device unreachable; the registry health check marks it offline
		} finally {
			this.polling = false;
		}
	}
}
