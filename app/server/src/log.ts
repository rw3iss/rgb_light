/** Minimal timestamped logger: `HH:MM:SS [area] message`. Set LOG_QUIET=1 to silence (tests). */
const quiet = () => process.env.LOG_QUIET === '1';
const ts = () => new Date().toTimeString().slice(0, 8);

export interface Logger {
	info(msg: string): void;
	warn(msg: string): void;
	error(msg: string, err?: unknown): void;
}

export function logger(area: string): Logger {
	const tag = `[${area}]`;
	return {
		info: (msg) => !quiet() && console.log(`${ts()} ${tag} ${msg}`),
		warn: (msg) => !quiet() && console.warn(`${ts()} ${tag} ${msg}`),
		error: (msg, err) => {
			if (quiet()) return;
			const detail = err instanceof Error ? `: ${err.message}` : err ? `: ${String(err)}` : '';
			console.error(`${ts()} ${tag} ${msg}${detail}`);
		},
	};
}
