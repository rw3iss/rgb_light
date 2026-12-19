import { IANA_TO_POSIX, ianaToPosix, isValidPosixTz, posixFromOffsets, posixOffset } from './tz';

describe('POSIX TZ mapping', () => {
	it('maps common IANA zones from the table', () => {
		expect(ianaToPosix('America/New_York')).toBe('EST5EDT,M3.2.0,M11.1.0');
		expect(ianaToPosix('Europe/Berlin')).toBe('CET-1CEST,M3.5.0,M10.5.0/3');
		expect(ianaToPosix('Asia/Kolkata')).toBe('IST-5:30');
		expect(ianaToPosix('UTC')).toBe('UTC0');
	});

	it('inverts the sign for POSIX offsets', () => {
		expect(posixOffset(-300)).toBe('5');
		expect(posixOffset(60)).toBe('-1');
		expect(posixOffset(330)).toBe('-5:30');
		expect(posixOffset(0)).toBe('0');
	});

	it('builds fixed-offset fallbacks', () => {
		expect(posixFromOffsets(180, 180)).toBe('<+03>-3');
		expect(posixFromOffsets(-210, -210)).toBe('<-0330>3:30');
	});

	it('guesses DST rules by hemisphere', () => {
		expect(posixFromOffsets(60, 120)).toBe('<+01>-1<+02>,M3.5.0,M10.5.0/3');
		expect(posixFromOffsets(660, 600)).toBe('<+10>-10<+11>,M10.1.0,M4.1.0/3');
	});

	it('falls back to Intl offsets for zones not in the table', () => {
		const tz = ianaToPosix('Asia/Kathmandu');
		expect(tz).toBe('<+0545>-5:45');
	});

	it('every table entry is a valid POSIX TZ string', () => {
		for (const [iana, tz] of Object.entries(IANA_TO_POSIX)) expect(isValidPosixTz(tz), iana).toBe(true);
		expect(isValidPosixTz('nonsense')).toBe(false);
		expect(isValidPosixTz('<+0545>-5:45')).toBe(true);
	});
});
