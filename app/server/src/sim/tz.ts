/**
 * POSIX TZ strings (as used by the firmware / ESP-IDF), e.g. "EST5EDT,M3.2.0,M11.1.0" or "UTC0".
 * Supports std/dst names (alpha or <quoted>), offsets [+-]hh[:mm[:ss]] (west of UTC is positive),
 * and Mm.w.d / Jn / n transition rules with optional /time. Missing rules default to the US rules.
 */

interface Rule {
	kind: 'M' | 'J' | 'N';
	m: number;
	w: number;
	d: number;
	n: number;
	/** Seconds after local midnight at which the transition happens. */
	time: number;
}

export interface PosixTz {
	/** Seconds EAST of UTC (local = utc + offset). */
	stdOffset: number;
	dstOffset: number | null;
	start: Rule | null;
	end: Rule | null;
}

function parseOffset(s: string): number {
	const m = /^([+-]?)(\d{1,3})(?::(\d{1,2}))?(?::(\d{1,2}))?$/.exec(s);
	if (!m) throw new Error(`bad offset: ${s}`);
	const v = Number(m[2]) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0);
	return m[1] === '-' ? -v : v;
}

function parseRule(s: string): Rule {
	const [date, time] = s.split('/');
	const t = time !== undefined ? parseOffset(time) : 7200;
	let m: RegExpExecArray | null;
	if ((m = /^M(\d{1,2})\.(\d)\.(\d)$/.exec(date))) return { kind: 'M', m: +m[1], w: +m[2], d: +m[3], n: 0, time: t };
	if ((m = /^J(\d{1,3})$/.exec(date))) return { kind: 'J', m: 0, w: 0, d: 0, n: +m[1], time: t };
	if ((m = /^(\d{1,3})$/.exec(date))) return { kind: 'N', m: 0, w: 0, d: 0, n: +m[1], time: t };
	throw new Error(`bad rule: ${s}`);
}

const NAME = /^(<[^>]+>|[A-Za-z]{3,})/;
const OFFSET = /^([+-]?\d{1,3}(?::\d{1,2}){0,2})/;

/** Parse a POSIX TZ string. Throws on invalid input. */
export function parsePosixTz(tz: string): PosixTz {
	let rest = tz.trim();
	const name1 = NAME.exec(rest);
	if (!name1) throw new Error(`bad TZ: ${tz}`);
	rest = rest.slice(name1[0].length);
	const off1 = OFFSET.exec(rest);
	if (!off1) throw new Error(`bad TZ offset: ${tz}`);
	rest = rest.slice(off1[0].length);
	const stdOffset = -parseOffset(off1[0]);
	if (!rest) return { stdOffset, dstOffset: null, start: null, end: null };
	const name2 = NAME.exec(rest);
	if (!name2) throw new Error(`bad TZ: ${tz}`);
	rest = rest.slice(name2[0].length);
	let dstOffset = stdOffset + 3600;
	const off2 = OFFSET.exec(rest);
	if (off2) {
		dstOffset = -parseOffset(off2[0]);
		rest = rest.slice(off2[0].length);
	}
	let start = parseRule('M3.2.0');
	let end = parseRule('M11.1.0');
	if (rest) {
		const parts = rest.split(',');
		if (parts.length !== 3 || parts[0] !== '') throw new Error(`bad TZ rules: ${tz}`);
		start = parseRule(parts[1]);
		end = parseRule(parts[2]);
	}
	return { stdOffset, dstOffset, start, end };
}

const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/** UTC seconds of local midnight (wall clock) of the rule's day in year y, as if local were UTC. */
function ruleDay(y: number, r: Rule): number {
	const jan1 = Date.UTC(y, 0, 1) / 1000;
	if (r.kind === 'J') return jan1 + (r.n - 1 + (isLeap(y) && r.n >= 60 ? 1 : 0)) * 86400;
	if (r.kind === 'N') return jan1 + r.n * 86400;
	const first = new Date(Date.UTC(y, r.m - 1, 1));
	const daysInMonth = new Date(Date.UTC(y, r.m, 0)).getUTCDate();
	let day = 1 + ((r.d - first.getUTCDay() + 7) % 7) + (r.w - 1) * 7;
	while (day > daysInMonth) day -= 7;
	return Date.UTC(y, r.m - 1, day) / 1000;
}

/** Offset east of UTC (s) in effect at a UTC epoch (s). */
export function utcOffsetAt(tz: PosixTz, epoch: number): number {
	if (tz.dstOffset === null || !tz.start || !tz.end) return tz.stdOffset;
	const y = new Date((epoch + tz.stdOffset) * 1000).getUTCFullYear();
	const startUtc = ruleDay(y, tz.start) + tz.start.time - tz.stdOffset;
	const endUtc = ruleDay(y, tz.end) + tz.end.time - tz.dstOffset;
	const dst = startUtc < endUtc ? epoch >= startUtc && epoch < endUtc : !(epoch >= endUtc && epoch < startUtc);
	return dst ? tz.dstOffset : tz.stdOffset;
}

/** Local seconds after midnight for a UTC epoch in a POSIX TZ (falls back to UTC if the TZ is invalid). */
export function localTod(tzString: string, epoch: number): number {
	let off = 0;
	try {
		off = utcOffsetAt(parsePosixTz(tzString), epoch);
	} catch {
		off = 0;
	}
	const local = Math.floor(epoch) + off;
	return ((local % 86400) + 86400) % 86400;
}

const fmtOffset = (westSec: number): string => {
	const sign = westSec < 0 ? '-' : '';
	const a = Math.abs(westSec);
	const h = Math.floor(a / 3600);
	const m = Math.floor((a % 3600) / 60);
	return `${sign}${h}${m ? `:${String(m).padStart(2, '0')}` : ''}`;
};

function abbreviation(date: Date, fallback: string): string {
	try {
		const part = new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' })
			.formatToParts(date)
			.find((p) => p.type === 'timeZoneName')?.value;
		if (part && /^[A-Za-z]{3,}$/.test(part)) return part;
	} catch {
		// ignore
	}
	return fallback;
}

/**
 * Build a POSIX TZ string that matches this PC's local zone for the current year
 * (transitions found by scanning the year hour by hour). Used as the simulators' default tz.
 */
export function localPosixTz(now = new Date()): string {
	const y = now.getFullYear();
	const t0 = Date.UTC(y, 0, 1);
	const offAt = (ms: number) => new Date(ms).getTimezoneOffset() * 60; // seconds west
	let stdWest = -Infinity;
	let dstWest = Infinity;
	const changes: { ms: number; west: number }[] = [];
	let prev = offAt(t0);
	for (let h = 0; h <= 366 * 24; h++) {
		const ms = t0 + h * 3600_000;
		const w = offAt(ms);
		stdWest = Math.max(stdWest, w);
		dstWest = Math.min(dstWest, w);
		if (w !== prev) changes.push({ ms, west: w });
		prev = w;
	}
	const stdName = abbreviation(new Date(Date.UTC(y, 0, 15)), 'STD');
	if (stdWest === dstWest || changes.length < 2) return `${stdName}${fmtOffset(stdWest)}`;
	const startCh = changes.find((c) => c.west === dstWest)!;
	const endCh = changes.find((c) => c.west === stdWest)!;
	const rule = (ms: number, wallWest: number) => {
		const wall = new Date(ms - wallWest * 1000); // wall clock before the change, as UTC fields
		const dom = wall.getUTCDate();
		const dim = new Date(Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth() + 1, 0)).getUTCDate();
		const week = dom + 7 > dim ? 5 : Math.ceil(dom / 7);
		const secs = wall.getUTCHours() * 3600 + wall.getUTCMinutes() * 60;
		const time = secs === 7200 ? '' : `/${Math.floor(secs / 3600)}${secs % 3600 ? `:${String((secs % 3600) / 60).padStart(2, '0')}` : ''}`;
		return `M${wall.getUTCMonth() + 1}.${week}.${wall.getUTCDay()}${time}`;
	};
	const dstDate = new Date(startCh.ms + 86400_000);
	const dstName = abbreviation(dstDate, 'DST');
	const dstPart = dstWest === stdWest - 3600 ? dstName : `${dstName}${fmtOffset(dstWest)}`;
	return `${stdName}${fmtOffset(stdWest)}${dstPart},${rule(startCh.ms, stdWest)},${rule(endCh.ms, dstWest)}`;
}
