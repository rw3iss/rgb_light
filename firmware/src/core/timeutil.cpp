#include "timeutil.h"

#include <cctype>

namespace aq {

// Howard Hinnant's days_from_civil / civil_from_days.
int64_t daysFromCivil(int y, int m, int d) {
	y -= m <= 2;
	const int64_t era = (y >= 0 ? y : y - 399) / 400;
	const unsigned yoe = (unsigned)(y - era * 400);
	const unsigned doy = (153 * (unsigned)(m + (m > 2 ? -3 : 9)) + 2) / 5 + (unsigned)d - 1;
	const unsigned doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
	return era * 146097 + (int64_t)doe - 719468;
}

CivilTime civilFromEpoch(int64_t epoch) {
	int64_t days = epoch / 86400;
	int64_t secs = epoch % 86400;
	if (secs < 0) {
		secs += 86400;
		days -= 1;
	}
	CivilTime t;
	t.hour = (int)(secs / 3600);
	t.minute = (int)(secs % 3600 / 60);
	t.second = (int)(secs % 60);
	t.weekday = (int)(((days % 7) + 11) % 7); // 1970-01-01 was a Thursday (4)
	const int64_t z = days + 719468;
	const int64_t era = (z >= 0 ? z : z - 146096) / 146097;
	const unsigned doe = (unsigned)(z - era * 146097);
	const unsigned yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
	const unsigned doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
	const unsigned mp = (5 * doy + 2) / 153;
	t.day = (int)(doy - (153 * mp + 2) / 5 + 1);
	t.month = (int)(mp < 10 ? mp + 3 : mp - 9);
	t.year = (int)((int64_t)yoe + era * 400 + (t.month <= 2));
	return t;
}

int64_t epochFromCivil(const CivilTime &t) {
	return daysFromCivil(t.year, t.month, t.day) * 86400 + t.hour * 3600 + t.minute * 60 + t.second;
}

int32_t todFromEpoch(int64_t epoch, int32_t offsetSec) {
	int64_t local = (epoch + offsetSec) % 86400;
	if (local < 0) local += 86400;
	return (int32_t)local;
}

bool parsePosixTzOffset(const char *tz, int32_t &offsetSec) {
	if (!tz) return false;
	const char *p = tz;
	if (*p == ':') return false; // implementation-defined form
	// standard-time name: <...> or 3+ letters
	if (*p == '<') {
		while (*p && *p != '>') p++;
		if (*p != '>') return false;
		p++;
	} else {
		const char *start = p;
		while (std::isalpha((unsigned char)*p)) p++;
		if (p - start < 3) return false;
	}
	int sign = 1;
	if (*p == '+' || *p == '-') {
		if (*p == '-') sign = -1;
		p++;
	}
	if (!std::isdigit((unsigned char)*p)) return false;
	int parts[3] = {0, 0, 0};
	for (int i = 0; i < 3; i++) {
		if (!std::isdigit((unsigned char)*p)) return false;
		int v = 0;
		while (std::isdigit((unsigned char)*p)) v = v * 10 + (*p++ - '0');
		parts[i] = v;
		if (*p != ':') break;
		p++;
	}
	if (parts[0] > 24 || parts[1] > 59 || parts[2] > 59) return false;
	// POSIX offsets are "hours west of UTC": EST5 = UTC-5.
	offsetSec = -sign * (parts[0] * 3600 + parts[1] * 60 + parts[2]);
	return true;
}

uint8_t toBcd(int v) { return (uint8_t)(((v / 10) << 4) | (v % 10)); }
int fromBcd(uint8_t v) { return (v >> 4) * 10 + (v & 0x0f); }

} // namespace aq
