import { readdir, stat, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { readJson, writeJsonAtomic } from '../util/fs';

/** Collection and key names: letters, digits, `_`, `-`, `.`; must start with a letter or digit; max 64 chars. */
const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;

export class StoreError extends Error {
	constructor(
		public status: number,
		message: string,
	) {
		super(message);
	}
}

export function isValidName(name: unknown): name is string {
	return typeof name === 'string' && NAME_RE.test(name) && !name.includes('..') && !name.endsWith('.tmp');
}

export interface StoreEntry<T = unknown> {
	key: string;
	value: T;
	/** Last modified, epoch ms. */
	updated: number;
}

/**
 * Persistent JSON key/value store: one file per key at <root>/<collection>/<key>.json.
 * Writes are atomic (temp file + rename).
 */
export class JsonStore {
	constructor(private root: string) {}

	private path(collection: string, key?: string): string {
		if (!isValidName(collection)) throw new StoreError(400, `invalid collection name: ${String(collection)}`);
		if (key === undefined) return join(this.root, collection);
		if (!isValidName(key)) throw new StoreError(400, `invalid key: ${String(key)}`);
		return join(this.root, collection, `${key}.json`);
	}

	async get<T = unknown>(collection: string, key: string): Promise<T | undefined> {
		return readJson<T>(this.path(collection, key));
	}

	async put<T>(collection: string, key: string, value: T): Promise<T> {
		if (value === undefined) throw new StoreError(400, 'missing JSON body');
		await writeJsonAtomic(this.path(collection, key), value);
		return value;
	}

	/** Returns false if the key did not exist. */
	async delete(collection: string, key: string): Promise<boolean> {
		try {
			await unlink(this.path(collection, key));
			return true;
		} catch (err) {
			if ((err as NodeJS.ErrnoException).code === 'ENOENT') return false;
			throw err;
		}
	}

	/** All entries of a collection, sorted by key. Missing collection = empty list. */
	async list<T = unknown>(collection: string): Promise<StoreEntry<T>[]> {
		const dir = this.path(collection);
		let names: string[];
		try {
			names = await readdir(dir);
		} catch (err) {
			if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
			throw err;
		}
		const out: StoreEntry<T>[] = [];
		for (const file of names.sort()) {
			if (!file.endsWith('.json')) continue;
			const key = file.slice(0, -5);
			if (!isValidName(key)) continue;
			const path = join(dir, file);
			try {
				const [value, st] = await Promise.all([readJson<T>(path), stat(path)]);
				if (value !== undefined) out.push({ key, value, updated: st.mtimeMs });
			} catch {
				// skip unreadable / corrupt entries
			}
		}
		return out;
	}
}
