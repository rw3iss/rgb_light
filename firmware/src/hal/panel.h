// Front panel I/O: 4 buttons + BOOT (active low), LED_STATUS + LED_NET (active high, LEDC PWM).
#pragma once

#include <cstdint>

namespace aq {
namespace panel {

void begin();
/** Bit i = button i (ButtonId order) pressed. */
uint8_t readButtons();
/** LED PWM duty 0..1 (already gamma-corrected; see core/panel_leds.h). */
void setLeds(float status, float net);

} // namespace panel
} // namespace aq
