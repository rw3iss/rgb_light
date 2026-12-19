import { Injectable, inject, signal } from '@angular/core';
import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import type { CollectionName, Stored } from './models';
import { ServerApi } from './server-api.service';
import { mergeCollections, normalizeRemote } from './sync';

export const COLLECTIONS: CollectionName[] = ['programs', 'drafts', 'settings', 'colorSets'];

interface AqualightDb extends DBSchema {
	programs: { key: string; value: Stored<unknown> };
	drafts: { key: string; value: Stored<unknown> };
	settings: { key: string; value: Stored<unknown> };
	colorSets: { key: string; value: Stored<unknown> };
}

export type ExportBundle = { app: 'aqualight'; version: 1; exportedAt: number } & Record<CollectionName, Stored<unknown>[]>;

/**
 * Offline-first storage: IndexedDB is the source of truth for the UI; records are
 * mirrored to the local server store (/api/store/:collection/:key) when it is reachable,
 * last-write-wins on updatedAt. Deletes are soft (tombstones) so they sync.
 */
@Injectable({ providedIn: 'root' })
export class PersistenceService {
	private readonly api = inject(ServerApi);
	private dbp: Promise<IDBPDatabase<AqualightDb>> | null = null;
	/** Whether writes should also go to the server right away. Set by ConnectionService. */
	serverReachable = false;
	/** Bumped on every local write (and after a sync pulls changes) so stores can reload. */
	readonly revision = signal(0);
	readonly lastSync = signal<{ at: number; pulled: number; pushed: number; error?: string } | null>(null);

	private db(): Promise<IDBPDatabase<AqualightDb>> {
		this.dbp ??= openDB<AqualightDb>('aqualight', 2, {
			upgrade(db) {
				for (const c of COLLECTIONS) if (!db.objectStoreNames.contains(c)) db.createObjectStore(c, { keyPath: 'key' });
			},
		});
		return this.dbp;
	}

	async get<T>(col: CollectionName, key: string): Promise<T | undefined> {
		const r = (await (await this.db()).get(col, key)) as Stored<T> | undefined;
		return r && !r.deleted ? r.value : undefined;
	}

	/** Live (non-deleted) records. */
	async list<T>(col: CollectionName): Promise<Stored<T>[]> {
		return ((await (await this.db()).getAll(col)) as Stored<T>[]).filter((r) => !r.deleted);
	}

	async put<T>(col: CollectionName, key: string, value: T): Promise<void> {
		await this.write(col, { key, updatedAt: Date.now(), value });
	}

	async delete(col: CollectionName, key: string): Promise<void> {
		const prev = await (await this.db()).get(col, key);
		await this.write(col, { key, updatedAt: Date.now(), deleted: true, value: prev?.value ?? null });
	}

	private async write(col: CollectionName, rec: Stored<unknown>): Promise<void> {
		await (await this.db()).put(col, rec);
		this.revision.update((v) => v + 1);
		if (this.serverReachable) this.api.storePut(col, rec.key, rec).catch(() => undefined);
	}

	/** Two-way sync of every collection with the server store. */
	async syncAll(): Promise<void> {
		let pulled = 0;
		let pushed = 0;
		try {
			const db = await this.db();
			for (const col of COLLECTIONS) {
				const local = (await db.getAll(col)) as Stored<unknown>[];
				const remote = normalizeRemote<unknown>(await this.api.storeList(col));
				const m = mergeCollections(local, remote);
				for (const r of m.toLocal) await db.put(col, r);
				for (const r of m.toRemote) await this.api.storePut(col, r.key, r);
				pulled += m.toLocal.length;
				pushed += m.toRemote.length;
			}
			if (pulled) this.revision.update((v) => v + 1);
			this.lastSync.set({ at: Date.now(), pulled, pushed });
		} catch (e) {
			this.lastSync.set({ at: Date.now(), pulled, pushed, error: e instanceof Error ? e.message : String(e) });
		}
	}

	async exportAll(): Promise<ExportBundle> {
		const db = await this.db();
		const out = { app: 'aqualight', version: 1, exportedAt: Date.now() } as ExportBundle;
		for (const c of COLLECTIONS) out[c] = (await db.getAll(c)) as Stored<unknown>[];
		return out;
	}

	/** Import a bundle; newer records win (same rule as sync). Returns the number of records written. */
	async importAll(bundle: unknown): Promise<number> {
		if (!bundle || typeof bundle !== 'object' || (bundle as { app?: unknown }).app !== 'aqualight')
			throw new Error('Not an AquaLight export file');
		const db = await this.db();
		let n = 0;
		for (const c of COLLECTIONS) {
			const incoming = normalizeRemote<unknown>((bundle as Record<string, unknown>)[c] ?? []);
			const m = mergeCollections((await db.getAll(c)) as Stored<unknown>[], incoming);
			for (const r of m.toLocal) {
				await db.put(c, r);
				if (this.serverReachable) this.api.storePut(c, r.key, r).catch(() => undefined);
				n++;
			}
		}
		this.revision.update((v) => v + 1);
		return n;
	}
}
