// LM75B temperature sensor (one per driver module) and PCF8563 RTC (on the brain).
#pragma once

#include <cstdint>

namespace aq {

namespace lm75 {
/** Read the temperature (deg C, 0.125 resolution) from the LM75 at addr. */
bool read(uint8_t addr, float &tempC);
} // namespace lm75

namespace pcf8563 {
/** Disable alarms / timer / CLKOUT. Returns false if the RTC does not answer. */
bool begin();
/** Read UTC epoch; valid = false when the oscillator stopped (VL flag, e.g. dead coin cell). */
bool read(int64_t &epoch, bool &valid);
/** Write UTC epoch (clears VL). */
bool write(int64_t epoch);
} // namespace pcf8563

} // namespace aq
