#include "panel.h"

#include "core/buttons.h"
#include "pins.h"

#include <Arduino.h>

namespace aq {
namespace panel {

namespace {
const int BUTTON_PINS[BTN_COUNT] = {pins::BTN_POWER, pins::BTN_MODE, pins::BTN_UP, pins::BTN_DOWN, pins::BTN_BOOT};
}

void begin() {
	for (int pin : BUTTON_PINS) pinMode(pin, INPUT_PULLUP);
	pinMode(pins::LED_STATUS, OUTPUT);
	pinMode(pins::LED_NET, OUTPUT);
	setLeds(false, false);
}

uint8_t readButtons() {
	uint8_t mask = 0;
	for (int i = 0; i < BTN_COUNT; i++)
		if (digitalRead(BUTTON_PINS[i]) == LOW) mask |= (uint8_t)(1u << i);
	return mask;
}

void setLeds(bool status, bool net) {
	digitalWrite(pins::LED_STATUS, status ? HIGH : LOW);
	digitalWrite(pins::LED_NET, net ? HIGH : LOW);
}

} // namespace panel
} // namespace aq
