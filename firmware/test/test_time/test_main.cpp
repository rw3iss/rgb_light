// Calendar math, time of day, POSIX TZ offsets, BCD.
#include "core/timeutil.h"

#include <unity.h>

using namespace aq;

void setUp() {}
void tearDown() {}

static void test_days_from_civil() {
	TEST_ASSERT_EQUAL_INT64(0, daysFromCivil(1970, 1, 1));
	TEST_ASSERT_EQUAL_INT64(10957, daysFromCivil(2000, 1, 1));
	TEST_ASSERT_EQUAL_INT64(-1, daysFromCivil(1969, 12, 31));
	TEST_ASSERT_EQUAL_INT64(daysFromCivil(2024, 2, 29) + 1, daysFromCivil(2024, 3, 1));
}

static void test_civil_epoch_2000() {
	CivilTime t = civilFromEpoch(946684800);
	TEST_ASSERT_EQUAL_INT(2000, t.year);
	TEST_ASSERT_EQUAL_INT(1, t.month);
	TEST_ASSERT_EQUAL_INT(1, t.day);
	TEST_ASSERT_EQUAL_INT(0, t.hour);
	TEST_ASSERT_EQUAL_INT(6, t.weekday); // Saturday
}

static void test_civil_epoch_zero() {
	CivilTime t = civilFromEpoch(0);
	TEST_ASSERT_EQUAL_INT(1970, t.year);
	TEST_ASSERT_EQUAL_INT(1, t.month);
	TEST_ASSERT_EQUAL_INT(1, t.day);
	TEST_ASSERT_EQUAL_INT(4, t.weekday); // Thursday
}

static void test_leap_day() {
	CivilTime c;
	c.year = 2024;
	c.month = 2;
	c.day = 29;
	c.hour = 12;
	c.minute = 30;
	c.second = 15;
	const int64_t e = epochFromCivil(c);
	TEST_ASSERT_EQUAL_INT64(1709209815, e);
	CivilTime t = civilFromEpoch(e);
	TEST_ASSERT_EQUAL_INT(2024, t.year);
	TEST_ASSERT_EQUAL_INT(2, t.month);
	TEST_ASSERT_EQUAL_INT(29, t.day);
	TEST_ASSERT_EQUAL_INT(12, t.hour);
	TEST_ASSERT_EQUAL_INT(30, t.minute);
	TEST_ASSERT_EQUAL_INT(15, t.second);
	TEST_ASSERT_EQUAL_INT(4, t.weekday); // Thursday
}

static void test_end_of_2099() {
	CivilTime c;
	c.year = 2099;
	c.month = 12;
	c.day = 31;
	c.hour = 23;
	c.minute = 59;
	c.second = 59;
	const int64_t e = epochFromCivil(c);
	TEST_ASSERT_EQUAL_INT64(4102444799LL, e);
	CivilTime t = civilFromEpoch(e);
	TEST_ASSERT_EQUAL_INT(2099, t.year);
	TEST_ASSERT_EQUAL_INT(12, t.month);
	TEST_ASSERT_EQUAL_INT(31, t.day);
	TEST_ASSERT_EQUAL_INT(23, t.hour);
	TEST_ASSERT_EQUAL_INT(59, t.minute);
	TEST_ASSERT_EQUAL_INT(59, t.second);
}

static void test_round_trip_range() {
	int checked = 0;
	for (int64_t e = 946684800; e <= 4102444799LL; e += 320000) { // ~3.7 days
		CivilTime t = civilFromEpoch(e);
		TEST_ASSERT_TRUE(t.month >= 1 && t.month <= 12);
		TEST_ASSERT_TRUE(t.day >= 1 && t.day <= 31);
		TEST_ASSERT_TRUE(t.weekday >= 0 && t.weekday <= 6);
		TEST_ASSERT_EQUAL_INT64(e, epochFromCivil(t));
		checked++;
		if (e > 946684800 + 30LL * 365 * 86400) break; // 30 years
	}
	TEST_ASSERT_TRUE(checked > 2900);
}

static void test_weekday_advances() {
	int wd = civilFromEpoch(946684800).weekday;
	for (int d = 1; d < 400; d++) {
		const int next = civilFromEpoch(946684800 + (int64_t)d * 86400).weekday;
		TEST_ASSERT_EQUAL_INT((wd + 1) % 7, next);
		wd = next;
	}
}

static void test_tod_from_epoch() {
	const int64_t noon = 1750000000 - (1750000000 % 86400) + 43200;
	TEST_ASSERT_EQUAL_INT32(43200, todFromEpoch(noon, 0));
	TEST_ASSERT_EQUAL_INT32(43200 - 18000, todFromEpoch(noon, -18000));
	TEST_ASSERT_EQUAL_INT32(43200 + 19800, todFromEpoch(noon, 19800));
}

static void test_tod_wraps() {
	const int64_t midnight = 86400LL * 20000;
	TEST_ASSERT_EQUAL_INT32(86400 - 18000, todFromEpoch(midnight, -18000));
	TEST_ASSERT_EQUAL_INT32(0, todFromEpoch(midnight, 0));
	TEST_ASSERT_EQUAL_INT32(86399, todFromEpoch(midnight - 1, 0));
	TEST_ASSERT_EQUAL_INT32(3600, todFromEpoch(midnight + 82800, 7200));
	TEST_ASSERT_EQUAL_INT32(86399, todFromEpoch(0, -1)); // negative local epoch
}

static void expectTz(const char *tz, int32_t expected) {
	int32_t off = 12345;
	TEST_ASSERT_TRUE_MESSAGE(parsePosixTzOffset(tz, off), tz);
	TEST_ASSERT_EQUAL_INT32_MESSAGE(expected, off, tz);
}

static void test_tz_valid() {
	expectTz("UTC0", 0);
	expectTz("EST5EDT,M3.2.0,M11.1.0", -18000);
	expectTz("CET-1CEST,M3.5.0,M10.5.0/3", 3600);
	expectTz("<+0530>-5:30", 19800);
	expectTz("IST-5:30", 19800);
	expectTz("NZST-12NZDT", 43200);
}

static void test_tz_invalid() {
	int32_t off = 777;
	TEST_ASSERT_FALSE(parsePosixTzOffset("", off));
	TEST_ASSERT_FALSE(parsePosixTzOffset("5", off));
	TEST_ASSERT_FALSE(parsePosixTzOffset("AB5", off));
	TEST_ASSERT_FALSE(parsePosixTzOffset(":Europe/Paris", off));
	TEST_ASSERT_FALSE(parsePosixTzOffset(nullptr, off));
	TEST_ASSERT_EQUAL_INT32(777, off); // untouched on failure
}

static void test_bcd() {
	for (int v = 0; v <= 99; v++) {
		TEST_ASSERT_EQUAL_INT(v, fromBcd(toBcd(v)));
	}
	TEST_ASSERT_EQUAL_UINT8(0x59, toBcd(59));
	TEST_ASSERT_EQUAL_INT(24, fromBcd(0x24));
}

int main(int, char **) {
	UNITY_BEGIN();
	RUN_TEST(test_days_from_civil);
	RUN_TEST(test_civil_epoch_2000);
	RUN_TEST(test_civil_epoch_zero);
	RUN_TEST(test_leap_day);
	RUN_TEST(test_end_of_2099);
	RUN_TEST(test_round_trip_range);
	RUN_TEST(test_weekday_advances);
	RUN_TEST(test_tod_from_epoch);
	RUN_TEST(test_tod_wraps);
	RUN_TEST(test_tz_valid);
	RUN_TEST(test_tz_invalid);
	RUN_TEST(test_bcd);
	return UNITY_END();
}
