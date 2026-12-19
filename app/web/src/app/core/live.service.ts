import { Injectable, inject, signal } from '@angular/core';
import { ServerApi } from './server-api.service';
import type { LocalServerMsg } from './shared';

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
