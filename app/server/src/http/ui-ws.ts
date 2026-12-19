/**
 * WS /ws for the web UI: LocalServerMsg stream. On connect: `devices` + the latest
 * `deviceState` of every device. Then device list changes, online changes, and each
 * device's state at most 4 Hz (latest wins).
 *
 * Client -> server: LocalClientMsg {type:"view", visible, open:[ids]}. The views of all clients are
 * aggregated (view.ts) and drive the device subscriptions (registry.setView). A client that has not
 * sent a view yet counts as visible with no tank page open.
 */
import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, WebSocket } from 'ws';
import type { DeviceState, LocalServerMsg } from '@aqualight/shared';
import type { DeviceRegistry } from '../devices/registry';
import { aggregateViews, parseViewMsg, type ClientView } from '../devices/view';

const STATE_HZ = 4;

export class UiSocket {
	private wss = new WebSocketServer({ noServer: true, maxPayload: 64 * 1024 });
	private dirty = new Map<string, DeviceState>();
	private timer: NodeJS.Timeout;
	private pingTimer: NodeJS.Timeout;
	private alive = new WeakSet<WebSocket>();
	private views = new Map<WebSocket, ClientView>();

	constructor(
		server: Server,
		private registry: DeviceRegistry,
	) {
		server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
			const path = (req.url ?? '').split('?')[0];
			if (path !== '/ws') {
				socket.destroy();
				return;
			}
			this.wss.handleUpgrade(req, socket, head, (ws) => this.onConnect(ws));
		});
		registry.on('devices', this.onDevices);
		registry.on('online', this.onOnline);
		registry.on('state', this.onState);
		this.timer = setInterval(() => this.flush(), 1000 / STATE_HZ);
		this.pingTimer = setInterval(() => this.ping(), 30_000);
	}

	get clientCount(): number {
		return this.wss.clients.size;
	}

	private onDevices = (data: ReturnType<DeviceRegistry['list']>) => this.broadcast({ type: 'devices', data });
	private onOnline = (id: string, online: boolean) => this.broadcast({ type: 'deviceOnline', id, online });
	private onState = (id: string, data: DeviceState) => void this.dirty.set(id, data);

	private onConnect(ws: WebSocket): void {
		this.alive.add(ws);
		ws.on('pong', () => this.alive.add(ws));
		ws.on('error', () => undefined);
		this.views.set(ws, { visible: true, open: [] });
		this.updateView();
		ws.on('message', (raw, isBinary) => {
			if (isBinary) return;
			let msg: unknown;
			try {
				msg = JSON.parse(raw.toString());
			} catch {
				return;
			}
			const view = parseViewMsg(msg);
			if (!view || !this.views.has(ws)) return;
			this.views.set(ws, view);
			this.updateView();
		});
		ws.on('close', () => {
			this.views.delete(ws);
			this.updateView();
		});
		this.send(ws, { type: 'devices', data: this.registry.list() });
		for (const d of this.registry.list()) {
			const s = this.registry.latestState(d.id);
			if (s) this.send(ws, { type: 'deviceState', id: d.id, data: s });
		}
	}

	private updateView(): void {
		this.registry.setView(aggregateViews(this.views.values()));
	}

	private flush(): void {
		if (!this.dirty.size) return;
		const batch = [...this.dirty];
		this.dirty.clear();
		for (const [id, data] of batch) this.broadcast({ type: 'deviceState', id, data });
	}

	private ping(): void {
		for (const ws of this.wss.clients) {
			if (!this.alive.has(ws)) {
				ws.terminate();
				continue;
			}
			this.alive.delete(ws);
			ws.ping();
		}
	}

	private send(ws: WebSocket, msg: LocalServerMsg): void {
		if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
	}

	private broadcast(msg: LocalServerMsg): void {
		if (!this.wss.clients.size) return;
		const data = JSON.stringify(msg);
		for (const ws of this.wss.clients) if (ws.readyState === WebSocket.OPEN) ws.send(data);
	}

	close(): void {
		clearInterval(this.timer);
		clearInterval(this.pingTimer);
		this.registry.off('devices', this.onDevices);
		this.registry.off('online', this.onOnline);
		this.registry.off('state', this.onState);
		this.views.clear();
		for (const ws of this.wss.clients) ws.close(1001, 'server shutting down');
		this.wss.close();
	}
}
