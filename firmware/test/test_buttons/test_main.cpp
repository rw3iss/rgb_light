// Front-panel button state machine.
#include "core/buttons.h"

#include <unity.h>

#include <vector>

using namespace aq;

void setUp() {}
void tearDown() {}

static const uint8_t POWER = 1 << BTN_POWER;
static const uint8_t MODE = 1 << BTN_MODE;
static const uint8_t UP = 1 << BTN_UP;
static const uint8_t DOWN = 1 << BTN_DOWN;
static const uint8_t BOOT = 1 << BTN_BOOT;

struct Rig {
	ButtonPanel panel;
	uint32_t now = 1000;
	std::vector<PanelAction> actions;
	std::vector<uint32_t> times;

	/** Hold `mask` for `ms` in 10 ms steps. */
	void hold(uint8_t mask, uint32_t ms) {
		for (uint32_t i = 0; i < ms; i += 10) step(mask);
	}
	void step(uint8_t mask) {
		now += 10;
		PanelAction out[ButtonPanel::MAX_ACTIONS];
		const int n = panel.update(mask, now, out, ButtonPanel::MAX_ACTIONS);
		for (int i = 0; i < n; i++) {
			actions.push_back(out[i]);
			times.push_back(now);
		}
	}
	int count(PanelAction a) const {
		int n = 0;
		for (PanelAction x : actions) n += x == a ? 1 : 0;
		return n;
	}
};

static void test_debounce_glitch() {
	Rig r;
	r.hold(0, 100);
	r.hold(POWER, 10);
	r.hold(0, 200);
	TEST_ASSERT_EQUAL_INT(0, (int)r.actions.size());
}

static void test_power_short() {
	Rig r;
	r.hold(0, 100);
	r.hold(POWER, 200);
	TEST_ASSERT_EQUAL_INT(0, (int)r.actions.size()); // fires on release
	r.hold(0, 100);
	TEST_ASSERT_EQUAL_INT(1, (int)r.actions.size());
	TEST_ASSERT_EQUAL_INT((int)PanelAction::PowerToggle, (int)r.actions[0]);
}

static void test_power_long() {
	Rig r;
	r.hold(POWER, 1500 + 100);
	TEST_ASSERT_EQUAL_INT(1, r.count(PanelAction::AllOff));
	r.hold(0, 200);
	r.hold(POWER, 3000);
	r.hold(0, 200);
	TEST_ASSERT_EQUAL_INT(2, r.count(PanelAction::AllOff));
	TEST_ASSERT_EQUAL_INT(0, r.count(PanelAction::PowerToggle));
	TEST_ASSERT_EQUAL_INT(2, (int)r.actions.size());
}

static void test_mode_short_and_long() {
	Rig r;
	r.hold(MODE, 200);
	r.hold(0, 100);
	TEST_ASSERT_EQUAL_INT(1, r.count(PanelAction::ModeCycle));
	r.hold(MODE, 1700);
	r.hold(0, 100);
	TEST_ASSERT_EQUAL_INT(1, r.count(PanelAction::EffectsToggle));
	TEST_ASSERT_EQUAL_INT(1, r.count(PanelAction::ModeCycle));
	TEST_ASSERT_EQUAL_INT(2, (int)r.actions.size());
}

static void test_mode_long_fires_on_release() {
	Rig r;
	r.hold(MODE, 2000);
	TEST_ASSERT_EQUAL_INT(0, (int)r.actions.size()); // still held: MODE + UP/DOWN may follow
	r.hold(0, 100);
	TEST_ASSERT_EQUAL_INT(1, r.count(PanelAction::EffectsToggle));
}

static void test_mode_plus_up_down() {
	Rig r;
	r.hold(MODE, 300);
	r.hold(MODE | UP, 100);
	r.hold(MODE, 100);
	r.hold(MODE | DOWN, 1500); // no repeat while MODE is held
	r.hold(MODE, 100);
	r.hold(MODE | UP, 100);
	r.hold(0, 200);
	TEST_ASSERT_EQUAL_INT(2, r.count(PanelAction::EffectsUp));
	TEST_ASSERT_EQUAL_INT(1, r.count(PanelAction::EffectsDown));
	TEST_ASSERT_EQUAL_INT(3, (int)r.actions.size()); // no mode step / effects toggle / master change
}

static void test_up_short() {
	Rig r;
	r.hold(UP, 200);
	r.hold(0, 100);
	TEST_ASSERT_EQUAL_INT(1, (int)r.actions.size());
	TEST_ASSERT_EQUAL_INT((int)PanelAction::MasterUp, (int)r.actions[0]);
}

static void test_up_hold_repeats() {
	Rig r;
	r.hold(UP, 1000);
	r.hold(0, 100);
	const int fine = r.count(PanelAction::MasterUpFine);
	TEST_ASSERT_INT_WITHIN(1, 6, fine);
	TEST_ASSERT_EQUAL_INT(0, r.count(PanelAction::MasterUp));
	TEST_ASSERT_EQUAL_INT(fine, (int)r.actions.size());
	// first repeat ~500 ms after the press (press edge at ~debounce), then every 100 ms
	TEST_ASSERT_UINT32_WITHIN(60, 500, r.times[0] - 1010);
	for (size_t i = 1; i < r.times.size(); i++) TEST_ASSERT_UINT32_WITHIN(10, 100, r.times[i] - r.times[i - 1]);
}

static void test_down_short_and_hold() {
	Rig r;
	r.hold(DOWN, 200);
	r.hold(0, 100);
	TEST_ASSERT_EQUAL_INT(1, r.count(PanelAction::MasterDown));
	r.actions.clear();
	r.hold(DOWN, 1000);
	r.hold(0, 100);
	TEST_ASSERT_INT_WITHIN(1, 6, r.count(PanelAction::MasterDownFine));
	TEST_ASSERT_EQUAL_INT(0, r.count(PanelAction::MasterDown));
	TEST_ASSERT_EQUAL_INT(0, r.count(PanelAction::MasterUpFine));
}

static void test_combo_identify() {
	Rig r;
	r.hold(UP | DOWN, 3000 + 200);
	r.hold(0, 200);
	TEST_ASSERT_EQUAL_INT(1, r.count(PanelAction::Identify));
	TEST_ASSERT_EQUAL_INT(1, (int)r.actions.size());
}

static void test_combo_short_gives_nothing() {
	Rig r;
	r.hold(UP | DOWN, 1000);
	r.hold(0, 200);
	TEST_ASSERT_EQUAL_INT(0, (int)r.actions.size());
}


static void test_combo_radio_wake() {
	Rig r;
	r.hold(POWER, 50); // POWER first, MODE a moment later
	r.hold(POWER | MODE, 3000 + 200);
	r.hold(0, 200);
	TEST_ASSERT_EQUAL_INT(1, r.count(PanelAction::RadioWake));
	TEST_ASSERT_EQUAL_INT(1, (int)r.actions.size()); // no power toggle / all off / mode step
	Rig s;
	s.hold(MODE, 50);
	s.hold(POWER | MODE, 1000); // too short
	s.hold(0, 200);
	TEST_ASSERT_EQUAL_INT(0, (int)s.actions.size());
}

static void test_combo_hotspot() {
	Rig r;
	r.hold(POWER | DOWN, 3000 + 200);
	r.hold(0, 200);
	TEST_ASSERT_EQUAL_INT(1, r.count(PanelAction::HotspotOpen));
	TEST_ASSERT_EQUAL_INT(1, (int)r.actions.size()); // no down repeat, no all off
	// release one button: the combo stays done until both are up
	Rig s;
	s.hold(POWER | DOWN, 3000 + 200);
	s.hold(DOWN, 300);
	s.hold(0, 200);
	TEST_ASSERT_EQUAL_INT(1, (int)s.actions.size());
}

static void test_boot() {
	Rig r;
	r.hold(BOOT, 5000 + 200);
	r.hold(0, 200);
	TEST_ASSERT_EQUAL_INT(1, r.count(PanelAction::WifiReset));
	TEST_ASSERT_EQUAL_INT(1, (int)r.actions.size());
	Rig s;
	s.hold(BOOT, 300);
	s.hold(0, 200);
	TEST_ASSERT_EQUAL_INT(0, (int)s.actions.size());
	Rig t;
	t.hold(BOOT, 4500);
	t.hold(0, 200);
	TEST_ASSERT_EQUAL_INT(0, (int)t.actions.size());
}

static void test_is_pressed() {
	Rig r;
	r.hold(MODE, 100);
	TEST_ASSERT_TRUE(r.panel.isPressed(BTN_MODE));
	TEST_ASSERT_FALSE(r.panel.isPressed(BTN_POWER));
	r.hold(0, 100);
	TEST_ASSERT_FALSE(r.panel.isPressed(BTN_MODE));
}

static void test_to_string() {
	TEST_ASSERT_EQUAL_STRING("none", toString(PanelAction::None));
	TEST_ASSERT_EQUAL_STRING("power", toString(PanelAction::PowerToggle));
	TEST_ASSERT_EQUAL_STRING("power-long", toString(PanelAction::AllOff));
	TEST_ASSERT_EQUAL_STRING("mode", toString(PanelAction::ModeCycle));
	TEST_ASSERT_EQUAL_STRING("mode-long", toString(PanelAction::EffectsToggle));
	TEST_ASSERT_EQUAL_STRING("up", toString(PanelAction::MasterUp));
	TEST_ASSERT_EQUAL_STRING("down", toString(PanelAction::MasterDown));
	TEST_ASSERT_EQUAL_STRING("up-hold", toString(PanelAction::MasterUpFine));
	TEST_ASSERT_EQUAL_STRING("down-hold", toString(PanelAction::MasterDownFine));
	TEST_ASSERT_EQUAL_STRING("mode+up", toString(PanelAction::EffectsUp));
	TEST_ASSERT_EQUAL_STRING("mode+down", toString(PanelAction::EffectsDown));
	TEST_ASSERT_EQUAL_STRING("identify", toString(PanelAction::Identify));
	TEST_ASSERT_EQUAL_STRING("boot-long", toString(PanelAction::WifiReset));
	TEST_ASSERT_EQUAL_STRING("radio-wake", toString(PanelAction::RadioWake));
	TEST_ASSERT_EQUAL_STRING("hotspot", toString(PanelAction::HotspotOpen));
}

int main(int, char **) {
	UNITY_BEGIN();
	RUN_TEST(test_debounce_glitch);
	RUN_TEST(test_power_short);
	RUN_TEST(test_power_long);
	RUN_TEST(test_mode_short_and_long);
	RUN_TEST(test_mode_long_fires_on_release);
	RUN_TEST(test_mode_plus_up_down);
	RUN_TEST(test_up_short);
	RUN_TEST(test_up_hold_repeats);
	RUN_TEST(test_down_short_and_hold);
	RUN_TEST(test_combo_identify);
	RUN_TEST(test_combo_short_gives_nothing);
	RUN_TEST(test_combo_radio_wake);
	RUN_TEST(test_combo_hotspot);
	RUN_TEST(test_boot);
	RUN_TEST(test_is_pressed);
	RUN_TEST(test_to_string);
	return UNITY_END();
}
