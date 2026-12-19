// PCA9685 16-channel PWM driver on one driver module.
#pragma once

#include <cstdint>

namespace aq {

class Pca9685 {
public:
	/** Configure the chip (MODE1 = AI, ALLCALL off; MODE2 = OUTDRV; prescale) and turn all outputs off. */
	bool begin(uint8_t addr, uint32_t pwmHz);
	/**
	 * Write 16 12-bit values. Only the span of changed outputs is sent (one auto-increment burst);
	 * nothing is sent when nothing changed. force = rewrite all 16.
	 */
	bool write(const uint16_t *values, bool force = false);
	/** True if the chip still has our MODE1 setup (false after a module power cycle). */
	bool configured();
	uint8_t address() const { return addr_; }

private:
	uint8_t addr_ = 0x40;
	uint16_t last_[16] = {};
	bool valid_ = false;
};

} // namespace aq
