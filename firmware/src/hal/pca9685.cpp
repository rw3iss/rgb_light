#include "pca9685.h"

#include "core/pca9685_regs.h"
#include "i2c_bus.h"

#include <Arduino.h>

namespace aq {

using namespace pca9685;

bool Pca9685::begin(uint8_t addr, uint32_t pwmHz) {
	addr_ = addr;
	valid_ = false;
	// The prescaler can only be written while the oscillator sleeps.
	if (!i2c::writeByte(addr_, REG_MODE1, MODE1_AI | MODE1_SLEEP)) return false;
	if (!i2c::writeByte(addr_, REG_PRE_SCALE, prescaleFor(pwmHz))) return false;
	if (!i2c::writeByte(addr_, REG_MODE2, MODE2_OUTDRV)) return false;
	// all outputs full off: ALL_LED_ON = 0, ALL_LED_OFF_H.full = 1
	const uint8_t allOff[4] = {0, 0, 0, FULL_BIT};
	if (!i2c::write(addr_, REG_ALL_LED_ON_L, allOff, sizeof allOff)) return false;
	if (!i2c::writeByte(addr_, REG_MODE1, MODE1_AI)) return false; // wake, ALLCALL off
	delayMicroseconds(500);                                       // oscillator start-up
	for (uint16_t &v : last_) v = 0;
	valid_ = true;
	return true;
}

bool Pca9685::configured() {
	uint8_t mode1 = 0;
	if (!i2c::read(addr_, REG_MODE1, &mode1, 1)) return false;
	return (mode1 & (MODE1_AI | MODE1_SLEEP | MODE1_ALLCALL)) == MODE1_AI;
}

bool Pca9685::write(const uint16_t *values, bool force) {
	int first = 0, last = CHANNELS - 1;
	if (!force && valid_ && !changedRange(last_, values, CHANNELS, first, last)) return true;
	if (force || !valid_) {
		first = 0;
		last = CHANNELS - 1;
	}
	uint8_t buf[4 * CHANNELS];
	const int count = last - first + 1;
	encodeRange(values, first, count, buf);
	if (!i2c::write(addr_, ledRegister(first), buf, 4 * count)) {
		valid_ = false;
		return false;
	}
	for (int i = first; i <= last; i++) last_[i] = values[i];
	valid_ = true;
	return true;
}

} // namespace aq
