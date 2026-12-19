// Indicator LED patterns (pure logic; hal/panel drives the pins).
//
//   LED_STATUS  on = running, slow blink = time not set, fast blink = thermal limit or no driver module
//   LED_NET     on = station connected, blink = setup AP, off = no Wi-Fi
#pragma once

#include <cstdint>

namespace aq {

enum class LedPattern : uint8_t { Off, On, SlowBlink, FastBlink };
enum class NetMode : uint8_t { None, Station, AccessPoint };

inline LedPattern statusPattern(bool thermalLimited, bool anyModule, bool timeValid) {
	if (thermalLimited || !anyModule) return LedPattern::FastBlink;
	if (!timeValid) return LedPattern::SlowBlink;
	return LedPattern::On;
}

inline LedPattern netPattern(NetMode mode) {
	switch (mode) {
	case NetMode::Station: return LedPattern::On;
	case NetMode::AccessPoint: return LedPattern::SlowBlink;
	default: return LedPattern::Off;
	}
}

/** LED level for a pattern at a time: slow = 1 Hz, fast = 4 Hz, 50 % duty. */
inline bool ledLevel(LedPattern p, uint64_t nowMs) {
	switch (p) {
	case LedPattern::On: return true;
	case LedPattern::SlowBlink: return (nowMs / 500) % 2 == 0;
	case LedPattern::FastBlink: return (nowMs / 125) % 2 == 0;
	default: return false;
	}
}

} // namespace aq
