// Front-panel button state machine (pure C++, fed with the raw pressed mask + a millisecond clock).
//
//   BTN1 POWER  short = toggle power            long 1.5 s = all off + mode off
//   BTN2 MODE   short = step Schedule -> Scene 1..N -> Schedule
//               long 1.5 s = toggle effects (fires on release, so MODE + UP / DOWN can follow)
//   BTN3 UP     short = master +10 %            hold = +2 % every 100 ms
//   BTN4 DOWN   short = master -10 %            hold = -2 % every 100 ms
//   MODE held + UP / DOWN = effects level +-10 % (MODE then does not step / toggle)
//   BTN3 + BTN4 held together 3 s = identify
//   POWER + MODE held together 3 s = wake Wi-Fi + BLE
//   POWER + DOWN held together 3 s = open the hotspot
//   (a combo suppresses the single-button actions of both buttons)
//   BOOT        held 5 s = forget Wi-Fi + start the setup AP
#pragma once

#include <cstdint>

namespace aq {

enum ButtonId : uint8_t { BTN_POWER = 0, BTN_MODE, BTN_UP, BTN_DOWN, BTN_BOOT, BTN_COUNT };

enum class PanelAction : uint8_t {
	None,
	PowerToggle,
	AllOff,
	ModeCycle, // MODE short: Schedule -> Scene 1..N -> Schedule
	EffectsToggle,
	MasterUp,       // +10 %
	MasterDown,     // -10 %
	MasterUpFine,   // +2 % (hold repeat)
	MasterDownFine, // -2 % (hold repeat)
	EffectsUp,      // MODE + UP: effects level +10 %
	EffectsDown,    // MODE + DOWN: effects level -10 %
	Identify,
	WifiReset,
	RadioWake,   // POWER + MODE 3 s
	HotspotOpen, // POWER + DOWN 3 s
};

const char *toString(PanelAction a);

struct ButtonTiming {
	uint32_t debounceMs = 30;
	uint32_t longMs = 1500;       // POWER / MODE long press
	uint32_t repeatDelayMs = 500; // UP / DOWN: hold this long before repeating
	uint32_t repeatMs = 100;      // UP / DOWN repeat interval
	uint32_t comboMs = 3000;      // two-button combos (identify, radio wake, hotspot)
	uint32_t bootHoldMs = 5000;   // BOOT -> Wi-Fi reset
};

class ButtonPanel {
public:
	static constexpr int MAX_ACTIONS = 8;

	explicit ButtonPanel(const ButtonTiming &timing = ButtonTiming()) : timing_(timing) {}

	/**
	 * Feed the raw state (bit i = button i pressed) at time nowMs.
	 * Writes up to maxOut actions to out and returns how many were written.
	 */
	int update(uint8_t pressedMask, uint32_t nowMs, PanelAction *out, int maxOut);

	/** Debounced state of one button. */
	bool isPressed(ButtonId id) const { return btn_[id].stable; }

private:
	struct Button {
		bool raw = false;
		bool stable = false;
		uint32_t rawSince = 0;
		uint32_t pressedAt = 0;
		uint32_t nextRepeat = 0;
		bool longFired = false; // a long / repeat action fired during this press
		bool consumed = false;  // press belongs to a combo; no actions for it
	};

	ButtonTiming timing_;
	Button btn_[BTN_COUNT];
	int combo_ = -1; // active entry of COMBOS, -1 = none
	bool comboFired_ = false;
	uint32_t comboSince_ = 0;
};

} // namespace aq
