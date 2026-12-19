import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';

export async function tempDir(): Promise<{ dir: string; cleanup(): Promise<void> }> {
	const dir = await mkdtemp(join(tmpdir(), 'aqualight-test-'));
	return { dir, cleanup: () => rm(dir, { recursive: true, force: true }) };
}

export async function req(base: string, path: string, init: { method?: string; body?: unknown; raw?: string; headers?: Record<string, string> } = {}) {
	const headers: Record<string, string> = { ...init.headers };
	let body: string | undefined = init.raw;
	if (init.body !== undefined) {
		body = JSON.stringify(init.body);
		headers['content-type'] ??= 'application/json';
	}
	const res = await fetch(base + path, { method: init.method ?? 'GET', headers, body });
	const text = await res.text();
	let json: any;
	try {
		json = JSON.parse(text);
	} catch {
		json = undefined;
	}
	return { status: res.status, json, text, headers: res.headers };
}

/** Collect WebSocket messages until `done(messages)` returns true (or timeout). */
export function collectWs(url: string, done: (msgs: any[]) => boolean, onOpen?: (ws: WebSocket) => void, timeoutMs = 5000): Promise<any[]> {
	return new Promise((resolve, reject) => {
		const ws = new WebSocket(url);
		const msgs: any[] = [];
		const timer = setTimeout(() => {
			ws.terminate();
			reject(new Error(`timeout; got ${msgs.map((m) => m.type).join(',')}`));
		}, timeoutMs);
		ws.on('open', () => onOpen?.(ws));
		ws.on('message', (raw) => {
			msgs.push(JSON.parse(raw.toString()));
			if (done(msgs)) {
				clearTimeout(timer);
				ws.close();
				resolve(msgs);
			}
		});
		ws.on('error', (err) => {
			clearTimeout(timer);
			reject(err);
		});
	});
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
