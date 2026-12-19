// Time helpers (pure C++): calendar math for the RTC, time of day, simple POSIX TZ offsets.
#pragma once

#include <cstdint>

namespace aq {

struct CivilTime {
	int year = 2000; // full year
	int month = 1;   // 1..12
	int day = 1;     // 1..31
	int hour = 0;
	int minute = 0;
	int second = 0;
	int weekday = 6; // 0 = Sunday (2000-01-01 was a Saturday)
};

/** Days since 1970-01-01 for a proleptic Gregorian date. */
int64_t daysFromCivil(int y, int m, int d);
CivilTime civilFromEpoch(int64_t epoch);
int64_t epochFromCivil(const CivilTime &t);

/** Seconds after local midnight for a UTC epoch and a fixed offset (local = utc + offset). */
int32_t todFromEpoch(int64_t epoch, int32_t offsetSec);

/**
 * Standard-time offset of a POSIX TZ string ("EST5EDT,M3.2.0,M11.1.0" -> -18000, "UTC0" -> 0,
 * "<+0530>-5:30" -> 19800). DST rules are ignored. Returns false if the string cannot be parsed.
 */
bool parsePosixTzOffset(const char *tz, int32_t &offsetSec);

uint8_t toBcd(int v);
int fromBcd(uint8_t v);

/** Epochs before this are treated as "clock not set" (2024-01-01). */
constexpr int64_t MIN_VALID_EPOCH = 1704067200;

} // namespace aq
