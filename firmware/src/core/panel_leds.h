// Panel indicator LED brightness policy (pure logic; docs/PROTOCOL.md "Panel LEDs").
// Final LED duty = pattern level (status_led.h, on / blink) x panelLedDuty().
#pragma once

#include "types.h"

#include <cmath>
#include <cstdint>

namespace aq {

/** Gamma for the night dim level: nightPct is perceived brightness, the PWM duty is pct^2.2. */
constexpr float PANEL_LED_GAMMA = 2.2f;

/** True if localHour (0..23) is in the dim window [from, to), wrapping midnight. from == to = all day. */
inline bool inNightWindow(int localHour, int from, int to) {
	if (from == to) return true;
	if (from < to) return localHour >= from && localHour < to;
	return localHour >= from || localHour < to;
}

/**
 * PWM duty multiplier 0..1 for the panel LEDs.
 *   msSinceActivity  time since the last button press (or boot)
 *   localHour        local hour 0..23 (ignored when !timeValid)
 * Mode night without valid time = full brightness.
 */
inline float panelLedDuty(const PanelLedConfig &c, uint64_t msSinceActivity, int localHour, bool timeValid) {
	switch (c.mode) {
	case PanelLedMode::Off: return 0.0f;
	case PanelLedMode::Idle: return msSinceActivity < (uint64_t)c.idleS * 1000u ? 1.0f : 0.0f;
	case PanelLedMode::Night: {
		if (!timeValid || !inNightWindow(localHour, c.nightFrom, c.nightTo)) return 1.0f;
		const float pct = c.nightPct < 0 ? 0.0f : c.nightPct > 100 ? 1.0f : c.nightPct / 100.0f;
		return std::pow(pct, PANEL_LED_GAMMA);
	}
	default: return 1.0f;
	}
}

} // namespace aq
