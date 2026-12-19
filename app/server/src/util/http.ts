/** fetch() JSON with a timeout. Throws on network errors, timeouts and non-2xx responses. */
export async function fetchJson<T>(url: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<T> {
	const { timeoutMs = 5000, ...rest } = init;
	const res = await fetch(url, { ...rest, signal: AbortSignal.timeout(timeoutMs) });
	if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
	return (await res.json()) as T;
}

/** Normalize a device base URL: add http://, drop trailing slash and path. */
export function normalizeBaseUrl(input: string): string {
	let s = input.trim();
	if (!/^https?:\/\//i.test(s)) s = `http://${s}`;
	const u = new URL(s);
	return `${u.protocol}//${u.host}`;
}
