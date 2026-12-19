import { Injectable, inject, signal } from '@angular/core';
import { ServerApi } from './server-api.service';
import type { LocalClientMsg, LocalServerMsg } from './shared';

/**
 * Live stream from the local server (WS /ws, LocalServerMsg). Reconnects with
 * exponential backoff (1 s .. 15 s) until disconnect() is called.
 */
@Injectable({ providedIn: 'root' })
export class LiveService {
	private readonly api = inject(ServerApi);
	private ws: WebSocket | null = null;
	private retryMs = 1000;
	private retryTimer: ReturnType<typeof setTimeout> | null = null;
	private wanted = false;
	readonly connected = signal(false);
	/** Increments on every (re)connect, so per-connection state (the view message) can be re-sent. */
	readonly sessions = signal(0);
	/** Set by DeviceStore. */
	handler: ((msg: LocalServerMsg) => void) | null = null;

	connect(): void {
		this.wanted = true;
		if (this.ws) return;
		let ws: WebSocket;
		try {
			ws = new WebSocket(this.api.wsUrl());
		} catch {
			this.scheduleRetry();
			return;
		}
		this.ws = ws;
		ws.onopen = () => {
			this.retryMs = 1000;
			this.connected.set(true);
			this.sessions.update((n) => n + 1);
		};
		ws.onmessage = (ev) => {
			try {
				const msg = JSON.parse(String(ev.data)) as LocalServerMsg;
				this.handler?.(msg);
			} catch {
				/* ignore malformed frames */
			}
		};
		ws.onclose = () => {
			this.ws = null;
			this.connected.set(false);
			if (this.wanted) this.scheduleRetry();
		};
		ws.onerror = () => ws.close();
	}

	/** Send a LocalClientMsg; false when the socket is not open (re-send on the next `sessions` change). */
	send(msg: LocalClientMsg): boolean {
		if (this.ws?.readyState !== WebSocket.OPEN) return false;
		this.ws.send(JSON.stringify(msg));
		return true;
	}

	disconnect(): void {
		this.wanted = false;
		if (this.retryTimer) clearTimeout(this.retryTimer);
		this.retryTimer = null;
		this.ws?.close();
		this.ws = null;
		this.connected.set(false);
	}

	private scheduleRetry(): void {
		if (this.retryTimer) return;
		this.retryTimer = setTimeout(() => {
			this.retryTimer = null;
			if (this.wanted) this.connect();
		}, this.retryMs);
		this.retryMs = Math.min(15000, this.retryMs * 2);
	}
}
