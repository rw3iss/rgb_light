#include "panel.h"

#include "core/buttons.h"
#include "pins.h"

#include <Arduino.h>

namespace aq {
namespace panel {

namespace {
const int BUTTON_PINS[BTN_COUNT] = {pins::BTN_POWER, pins::BTN_MODE, pins::BTN_UP, pins::BTN_DOWN, pins::BTN_BOOT};
constexpr uint32_t LED_PWM_HZ = 5000; // well above flicker
constexpr uint8_t LED_PWM_BITS = 12;  // fine steps for the gamma-dimmed night level
constexpr uint32_t LED_PWM_MAX = (1u << LED_PWM_BITS) - 1;

uint32_t dutyOf(float level) {
	if (!(level > 0.0f)) return 0;
	if (level >= 1.0f) return LED_PWM_MAX;
	const uint32_t d = (uint32_t)(level * LED_PWM_MAX + 0.5f);
	return d ? d : 1; // a lit LED never rounds to dark
}
} // namespace

void begin() {
	for (int pin : BUTTON_PINS) pinMode(pin, INPUT_PULLUP);
	// Arduino-ESP32 3.x LEDC API: the pin picks a free channel itself.
	ledcAttach(pins::LED_STATUS, LED_PWM_HZ, LED_PWM_BITS);
	ledcAttach(pins::LED_NET, LED_PWM_HZ, LED_PWM_BITS);
	setLeds(0.0f, 0.0f);
}

uint8_t readButtons() {
	uint8_t mask = 0;
	for (int i = 0; i < BTN_COUNT; i++)
		if (digitalRead(BUTTON_PINS[i]) == LOW) mask |= (uint8_t)(1u << i);
	return mask;
}

void setLeds(float status, float net) {
	ledcWrite(pins::LED_STATUS, dutyOf(status));
	ledcWrite(pins::LED_NET, dutyOf(net));
}

} // namespace panel
} // namespace aq
