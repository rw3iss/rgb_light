import { mkdir, readFile, rename, writeFile, unlink } from 'node:fs/promises';
import { dirname } from 'node:path';
import { randomBytes } from 'node:crypto';

/** Write a file atomically: write a temp file in the same folder, then rename over the target. */
export async function writeFileAtomic(path: string, data: string): Promise<void> {
	await mkdir(dirname(path), { recursive: true });
	const tmp = `${path}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
	try {
		await writeFile(tmp, data, 'utf8');
		await rename(tmp, path);
	} catch (err) {
		await unlink(tmp).catch(() => undefined);
		throw err;
	}
}

export async function writeJsonAtomic(path: string, value: unknown): Promise<void> {
	await writeFileAtomic(path, JSON.stringify(value, null, '\t') + '\n');
}

/** Read and parse a JSON file; undefined if it does not exist. Throws on invalid JSON. */
export async function readJson<T>(path: string): Promise<T | undefined> {
	try {
		return JSON.parse(await readFile(path, 'utf8')) as T;
	} catch (err) {
		if ((err as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
		throw err;
	}
}
