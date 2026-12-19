/**
 * Live state link to one device: WebSocket ws://<device>/ws with reconnect + exponential backoff.
 * While the socket is down, polls GET /api/state at 2 Hz so the UI keeps updating.
 */
import { WebSocket } from 'ws';
import type { DeviceState, ServerMsg } from '@aqualight/shared';
import { fetchJson } from '../util/http';

const POLL_MS = 500;
const BACKOFF_MIN_MS = 1000;
const BACKOFF_MAX_MS = 30000;

export interface LiveHandlers {
	state(data: DeviceState): void;
	event?(msg: Extract<ServerMsg, { type: 'event' }>): void;
}

export class LiveLink {
	private ws: WebSocket | null = null;
	private open = false;
	private stopped = true;
	private backoff = BACKOFF_MIN_MS;
	private reconnectTimer: NodeJS.Timeout | null = null;
	private pollTimer: NodeJS.Timeout | null = null;
	private polling = false;

	constructor(
		private baseUrl: string,
		private handlers: LiveHandlers,
	) {}

	get mode(): 'ws' | 'poll' | 'stopped' {
		return this.stopped ? 'stopped' : this.open ? 'ws' : 'poll';
	}

	start(): void {
		if (!this.stopped) return;
		this.stopped = false;
		this.connect();
	}

	stop(): void {
		this.stopped = true;
		this.open = false;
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

	private connect(): void {
		if (this.stopped) return;
		const ws = new WebSocket(`${this.baseUrl.replace(/^http/, 'ws')}/ws`, { handshakeTimeout: 5000 });
		this.ws = ws;
		ws.on('open', () => {
			this.open = true;
			this.backoff = BACKOFF_MIN_MS;
			this.stopPolling();
			ws.send(JSON.stringify({ type: 'hello', client: 'aqualight-server' }));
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
		});
		ws.on('error', () => undefined); // 'close' follows
		ws.on('close', () => {
			if (this.ws !== ws) return;
			this.open = false;
			this.ws = null;
			if (this.stopped) return;
			this.startPolling();
			this.reconnectTimer = setTimeout(() => this.connect(), this.backoff);
			this.backoff = Math.min(BACKOFF_MAX_MS, this.backoff * 2);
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
