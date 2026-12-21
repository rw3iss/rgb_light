// Panel indicator LED policy (docs/PROTOCOL.md "Panel LEDs"): modes, idle timeout, night window, gamma.
#include "core/panel_leds.h"
#include "core/status_led.h"

#include <cmath>
#include <unity.h>

using namespace aq;

void setUp() {}
void tearDown() {}

static PanelLedConfig cfg(PanelLedMode mode) {
	PanelLedConfig c;
	c.mode = mode;
	return c;
}

static void test_defaults() {
	PanelLedConfig c;
	TEST_ASSERT_TRUE(c.mode == PanelLedMode::On);
	TEST_ASSERT_EQUAL_INT(10, c.idleS);
	TEST_ASSERT_EQUAL_INT(50, c.nightPct);
	TEST_ASSERT_EQUAL_INT(18, c.nightFrom);
	TEST_ASSERT_EQUAL_INT(6, c.nightTo);
}

static void test_on_and_off() {
	for (int h = 0; h < 24; h++) {
		TEST_ASSERT_EQUAL_FLOAT(1.0f, panelLedDuty(cfg(PanelLedMode::On), 999999999, h, true));
		TEST_ASSERT_EQUAL_FLOAT(0.0f, panelLedDuty(cfg(PanelLedMode::Off), 0, h, true));
	}
	TEST_ASSERT_EQUAL_FLOAT(1.0f, panelLedDuty(cfg(PanelLedMode::On), 0, 0, false));
	TEST_ASSERT_EQUAL_FLOAT(0.0f, panelLedDuty(cfg(PanelLedMode::Off), 0, 0, false));
}

static void test_idle_timeout() {
	PanelLedConfig c = cfg(PanelLedMode::Idle);
	c.idleS = 10;
	TEST_ASSERT_EQUAL_FLOAT(1.0f, panelLedDuty(c, 0, 12, true));     // boot / press
	TEST_ASSERT_EQUAL_FLOAT(1.0f, panelLedDuty(c, 9999, 12, true));  // still lit
	TEST_ASSERT_EQUAL_FLOAT(0.0f, panelLedDuty(c, 10000, 12, true)); // dark after idleS
	TEST_ASSERT_EQUAL_FLOAT(0.0f, panelLedDuty(c, 3600000, 12, false));
	c.idleS = 2;
	TEST_ASSERT_EQUAL_FLOAT(1.0f, panelLedDuty(c, 1999, 0, false));
	TEST_ASSERT_EQUAL_FLOAT(0.0f, panelLedDuty(c, 2000, 0, false));
}

static void test_night_window() {
	// default 18 -> 6 wraps midnight
	TEST_ASSERT_FALSE(inNightWindow(17, 18, 6));
	TEST_ASSERT_TRUE(inNightWindow(18, 18, 6));
	TEST_ASSERT_TRUE(inNightWindow(23, 18, 6));
	TEST_ASSERT_TRUE(inNightWindow(0, 18, 6));
	TEST_ASSERT_TRUE(inNightWindow(5, 18, 6));
	TEST_ASSERT_FALSE(inNightWindow(6, 18, 6));
	TEST_ASSERT_FALSE(inNightWindow(12, 18, 6));
	// same-day window
	TEST_ASSERT_FALSE(inNightWindow(1, 2, 5));
	TEST_ASSERT_TRUE(inNightWindow(2, 2, 5));
	TEST_ASSERT_TRUE(inNightWindow(4, 2, 5));
	TEST_ASSERT_FALSE(inNightWindow(5, 2, 5));
	// from == to: all day
	for (int h = 0; h < 24; h++) TEST_ASSERT_TRUE(inNightWindow(h, 7, 7));
}

static void test_night_dim_gamma() {
	PanelLedConfig c = cfg(PanelLedMode::Night);
	const float half = std::pow(0.5f, 2.2f); // ~0.2176
	TEST_ASSERT_FLOAT_WITHIN(1e-4f, 0.2176f, half);
	TEST_ASSERT_FLOAT_WITHIN(1e-6f, half, panelLedDuty(c, 0, 22, true));
	TEST_ASSERT_FLOAT_WITHIN(1e-6f, half, panelLedDuty(c, 0, 3, true));
	TEST_ASSERT_EQUAL_FLOAT(1.0f, panelLedDuty(c, 0, 12, true)); // daytime: full
	TEST_ASSERT_EQUAL_FLOAT(1.0f, panelLedDuty(c, 0, 22, false)); // no valid time: full
	c.nightPct = 100;
	TEST_ASSERT_EQUAL_FLOAT(1.0f, panelLedDuty(c, 0, 22, true));
	c.nightPct = 1;
	const float d = panelLedDuty(c, 0, 22, true);
	TEST_ASSERT_TRUE(d > 0.0f && d < 0.001f);
	// activity does not matter in night mode
	c.nightPct = 50;
	TEST_ASSERT_FLOAT_WITHIN(1e-6f, half, panelLedDuty(c, 999999999, 22, true));
}

static void test_pattern_times_duty() {
	// final level = pattern level x duty: blink off phases stay dark, on phases take the duty
	PanelLedConfig c = cfg(PanelLedMode::Night);
	const float duty = panelLedDuty(c, 0, 23, true);
	const float on = ledLevel(LedPattern::SlowBlink, 0) ? duty : 0.0f;
	const float off = ledLevel(LedPattern::SlowBlink, 500) ? duty : 0.0f;
	TEST_ASSERT_FLOAT_WITHIN(1e-6f, duty, on);
	TEST_ASSERT_EQUAL_FLOAT(0.0f, off);
}

int main(int, char **) {
	UNITY_BEGIN();
	RUN_TEST(test_defaults);
	RUN_TEST(test_on_and_off);
	RUN_TEST(test_idle_timeout);
	RUN_TEST(test_night_window);
	RUN_TEST(test_night_dim_gamma);
	RUN_TEST(test_pattern_times_duty);
	return UNITY_END();
}
