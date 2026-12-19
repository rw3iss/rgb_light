import type { Stored } from './models';

/** Result of merging a local and a remote collection (last-write-wins on updatedAt). */
export interface MergeResult<T> {
	/** Final merged records (including soft-deleted tombstones). */
	merged: Stored<T>[];
	/** Records the local store must write (remote was newer or local missing). */
	toLocal: Stored<T>[];
	/** Records the server must receive (local was newer or remote missing). */
	toRemote: Stored<T>[];
}

/**
 * Last-write-wins merge by key. Ties keep the local copy and send nothing.
 * Tombstones (deleted: true) take part like any record so deletes propagate.
 */
export function mergeCollections<T>(local: Stored<T>[], remote: Stored<T>[]): MergeResult<T> {
	const l = new Map(local.map((r) => [r.key, r]));
	const r = new Map(remote.map((x) => [x.key, x]));
	const keys = new Set([...l.keys(), ...r.keys()]);
	const out: MergeResult<T> = { merged: [], toLocal: [], toRemote: [] };
	for (const k of [...keys].sort()) {
		const a = l.get(k);
		const b = r.get(k);
		if (a && !b) {
			out.merged.push(a);
			out.toRemote.push(a);
		} else if (!a && b) {
			out.merged.push(b);
			out.toLocal.push(b);
		} else if (a && b) {
			if (b.updatedAt > a.updatedAt) {
				out.merged.push(b);
				out.toLocal.push(b);
			} else if (a.updatedAt > b.updatedAt) {
				out.merged.push(a);
				out.toRemote.push(a);
			} else out.merged.push(a);
		}
	}
	return out;
}

/**
 * Normalize whatever GET /api/store/:collection returns into Stored records.
 * Accepts: Stored[] | {key, value: Stored}[] | Record<key, Stored> | Record<key, value>.
 */
export function normalizeRemote<T>(raw: unknown): Stored<T>[] {
	const isStored = (v: unknown): v is Stored<T> =>
		!!v && typeof v === 'object' && 'key' in v && 'updatedAt' in v && 'value' in v;
	const fromEntry = (key: string, v: unknown): Stored<T> | null => {
		if (isStored(v)) return v;
		if (v && typeof v === 'object' && 'value' in v && isStored((v as { value: unknown }).value))
			return (v as { value: Stored<T> }).value;
		if (v && typeof v === 'object') {
			const upd = (v as { updatedAt?: unknown }).updatedAt;
			return { key, updatedAt: typeof upd === 'number' ? upd : 0, value: v as T };
		}
		return null;
	};
	const out: Stored<T>[] = [];
	if (Array.isArray(raw)) {
		raw.forEach((v, i) => {
			const key = v && typeof v === 'object' && 'key' in v ? String((v as { key: unknown }).key) : String(i);
			const s = fromEntry(key, v);
			if (s) out.push(s);
		});
	} else if (raw && typeof raw === 'object') {
		for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
			const s = fromEntry(k, v);
			if (s) out.push(s);
		}
	}
	return out;
}
