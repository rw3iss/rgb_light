// Front panel I/O: 4 buttons + BOOT (active low), LED_STATUS + LED_NET (active high).
#pragma once

#include <cstdint>

namespace aq {
namespace panel {

void begin();
/** Bit i = button i (ButtonId order) pressed. */
uint8_t readButtons();
void setLeds(bool status, bool net);

} // namespace panel
} // namespace aq
