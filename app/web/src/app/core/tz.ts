/**
 * IANA time zone -> POSIX TZ string (what the firmware's setenv("TZ") / configTzTime expects).
 * Covers common zones; anything else falls back to a fixed-offset string derived from the
 * browser's current UTC offsets (DST rules guessed for the northern / southern hemisphere).
 */
export const IANA_TO_POSIX: Readonly<Record<string, string>> = {
	UTC: 'UTC0',
	'Etc/UTC': 'UTC0',
	'Etc/GMT': 'GMT0',
	// North America
	'America/New_York': 'EST5EDT,M3.2.0,M11.1.0',
	'America/Detroit': 'EST5EDT,M3.2.0,M11.1.0',
	'America/Toronto': 'EST5EDT,M3.2.0,M11.1.0',
	'America/Chicago': 'CST6CDT,M3.2.0,M11.1.0',
	'America/Winnipeg': 'CST6CDT,M3.2.0,M11.1.0',
	'America/Mexico_City': 'CST6',
	'America/Denver': 'MST7MDT,M3.2.0,M11.1.0',
	'America/Edmonton': 'MST7MDT,M3.2.0,M11.1.0',
	'America/Phoenix': 'MST7',
	'America/Los_Angeles': 'PST8PDT,M3.2.0,M11.1.0',
	'America/Vancouver': 'PST8PDT,M3.2.0,M11.1.0',
	'America/Anchorage': 'AKST9AKDT,M3.2.0,M11.1.0',
	'Pacific/Honolulu': 'HST10',
	'America/Halifax': 'AST4ADT,M3.2.0,M11.1.0',
	'America/St_Johns': 'NST3:30NDT,M3.2.0,M11.1.0',
	'America/Puerto_Rico': 'AST4',
	// South America
	'America/Sao_Paulo': '<-03>3',
	'America/Argentina/Buenos_Aires': '<-03>3',
	'America/Bogota': '<-05>5',
	'America/Lima': '<-05>5',
	'America/Santiago': '<-04>4<-03>,M9.1.6/24,M4.1.6/24',
	// Europe
	'Europe/London': 'GMT0BST,M3.5.0/1,M10.5.0',
	'Europe/Dublin': 'IST-1GMT0,M10.5.0,M3.5.0/1',
	'Europe/Lisbon': 'WET0WEST,M3.5.0/1,M10.5.0',
	'Europe/Paris': 'CET-1CEST,M3.5.0,M10.5.0/3',
	'Europe/Berlin': 'CET-1CEST,M3.5.0,M10.5.0/3',
	'Europe/Madrid': 'CET-1CEST,M3.5.0,M10.5.0/3',
	'Europe/Rome': 'CET-1CEST,M3.5.0,M10.5.0/3',
	'Europe/Amsterdam': 'CET-1CEST,M3.5.0,M10.5.0/3',
	'Europe/Brussels': 'CET-1CEST,M3.5.0,M10.5.0/3',
	'Europe/Vienna': 'CET-1CEST,M3.5.0,M10.5.0/3',
	'Europe/Zurich': 'CET-1CEST,M3.5.0,M10.5.0/3',
	'Europe/Stockholm': 'CET-1CEST,M3.5.0,M10.5.0/3',
	'Europe/Oslo': 'CET-1CEST,M3.5.0,M10.5.0/3',
	'Europe/Copenhagen': 'CET-1CEST,M3.5.0,M10.5.0/3',
	'Europe/Warsaw': 'CET-1CEST,M3.5.0,M10.5.0/3',
	'Europe/Prague': 'CET-1CEST,M3.5.0,M10.5.0/3',
	'Europe/Budapest': 'CET-1CEST,M3.5.0,M10.5.0/3',
	'Europe/Athens': 'EET-2EEST,M3.5.0/3,M10.5.0/4',
	'Europe/Helsinki': 'EET-2EEST,M3.5.0/3,M10.5.0/4',
	'Europe/Kyiv': 'EET-2EEST,M3.5.0/3,M10.5.0/4',
	'Europe/Kiev': 'EET-2EEST,M3.5.0/3,M10.5.0/4',
	'Europe/Bucharest': 'EET-2EEST,M3.5.0/3,M10.5.0/4',
	'Europe/Istanbul': '<+03>-3',
	'Europe/Moscow': 'MSK-3',
	// Africa / Middle East
	'Africa/Cairo': 'EET-2EEST,M4.5.5/0,M10.5.4/24',
	'Africa/Johannesburg': 'SAST-2',
	'Africa/Lagos': 'WAT-1',
	'Africa/Nairobi': 'EAT-3',
	'Asia/Dubai': '<+04>-4',
	'Asia/Jerusalem': 'IST-2IDT,M3.4.4/26,M10.5.0',
	'Asia/Riyadh': '<+03>-3',
	// Asia
	'Asia/Kolkata': 'IST-5:30',
	'Asia/Calcutta': 'IST-5:30',
	'Asia/Karachi': 'PKT-5',
	'Asia/Dhaka': '<+06>-6',
	'Asia/Bangkok': '<+07>-7',
	'Asia/Jakarta': 'WIB-7',
	'Asia/Ho_Chi_Minh': '<+07>-7',
	'Asia/Singapore': '<+08>-8',
	'Asia/Kuala_Lumpur': '<+08>-8',
	'Asia/Manila': 'PST-8',
	'Asia/Shanghai': 'CST-8',
	'Asia/Hong_Kong': 'HKT-8',
	'Asia/Taipei': 'CST-8',
	'Asia/Seoul': 'KST-9',
	'Asia/Tokyo': 'JST-9',
	// Oceania
	'Australia/Perth': 'AWST-8',
	'Australia/Adelaide': 'ACST-9:30ACDT,M10.1.0,M4.1.0/3',
	'Australia/Darwin': 'ACST-9:30',
	'Australia/Brisbane': 'AEST-10',
	'Australia/Sydney': 'AEST-10AEDT,M10.1.0,M4.1.0/3',
	'Australia/Melbourne': 'AEST-10AEDT,M10.1.0,M4.1.0/3',
	'Australia/Hobart': 'AEST-10AEDT,M10.1.0,M4.1.0/3',
	'Pacific/Auckland': 'NZST-12NZDT,M9.5.0,M4.1.0/3',
};

/** Format a UTC offset in minutes east of UTC as a POSIX offset (sign inverted: UTC-5 -> "5"). */
export function posixOffset(minutesEast: number): string {
	const west = -minutesEast;
	const sign = west < 0 ? '-' : '';
	const abs = Math.abs(west);
	const h = Math.floor(abs / 60);
	const m = abs % 60;
	return `${sign}${h}${m ? ':' + String(m).padStart(2, '0') : ''}`;
}

/** "<+0530>" style quoted abbreviation for a UTC offset. */
function offsetName(minutesEast: number): string {
	const sign = minutesEast < 0 ? '-' : '+';
	const abs = Math.abs(minutesEast);
	const hh = String(Math.floor(abs / 60)).padStart(2, '0');
	const mm = abs % 60 ? String(abs % 60).padStart(2, '0') : '';
	return `<${sign}${hh}${mm}>`;
}

/**
 * Fallback POSIX string from two UTC offsets (minutes east of UTC) sampled in January and July.
 * No DST -> fixed. DST -> EU-style rules in the north, AU-style in the south (best guess).
 */
export function posixFromOffsets(janEast: number, julEast: number): string {
	if (janEast === julEast) return `${offsetName(janEast)}${posixOffset(janEast)}`;
	const std = Math.min(janEast, julEast);
	const dst = Math.max(janEast, julEast);
	const northern = julEast > janEast;
	const rules = northern ? ',M3.5.0,M10.5.0/3' : ',M10.1.0,M4.1.0/3';
	const dstPart = dst - std === 60 ? offsetName(dst) : `${offsetName(dst)}${posixOffset(dst)}`;
	return `${offsetName(std)}${posixOffset(std)}${dstPart}${rules}`;
}

/** POSIX TZ for an IANA zone; uses the table, else the offsets the given Date API reports for that zone. */
export function ianaToPosix(iana: string, year = new Date().getFullYear()): string {
	const hit = IANA_TO_POSIX[iana];
	if (hit) return hit;
	const east = (month: number): number => {
		const d = new Date(Date.UTC(year, month, 15, 12));
		try {
			const parts = new Intl.DateTimeFormat('en-US', { timeZone: iana, timeZoneName: 'longOffset' }).formatToParts(d);
			const name = parts.find((p) => p.type === 'timeZoneName')?.value ?? 'GMT';
			const m = /GMT([+-])(\d{2}):?(\d{2})?/.exec(name);
			if (!m) return 0;
			return (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0));
		} catch {
			return -d.getTimezoneOffset();
		}
	};
	return posixFromOffsets(east(0), east(6));
}

/** The browser's IANA zone and its POSIX TZ string. */
export function browserTz(): { iana: string; posix: string } {
	const iana = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
	return { iana, posix: ianaToPosix(iana) };
}

/** Light validation of a POSIX TZ string (std name + offset [+ dst name [offset] [,rule,rule]]). */
export function isValidPosixTz(tz: string): boolean {
	return /^(<[+-]?[A-Za-z0-9+-]{1,10}>|[A-Za-z]{3,6})[+-]?\d{1,2}(:\d{2}){0,2}((<[+-]?[A-Za-z0-9+-]{1,10}>|[A-Za-z]{3,6})([+-]?\d{1,2}(:\d{2}){0,2})?(,(M\d{1,2}\.\d\.\d|J?\d{1,3})(\/[+-]?\d{1,3}(:\d{2}){0,2})?){2})?$/.test(
		tz.trim(),
	);
}
