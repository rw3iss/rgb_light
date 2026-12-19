#include "pca9685_regs.h"

#include <cmath>

namespace aq {
namespace pca9685 {

uint8_t prescaleFor(uint32_t hz, uint32_t oscHz) {
	if (hz == 0) return 255;
	const double p = std::floor((double)oscHz / (4096.0 * hz) + 0.5) - 1;
	if (p < 3) return 3;
	if (p > 255) return 255;
	return (uint8_t)p;
}

double frequencyFor(uint8_t prescale, uint32_t oscHz) { return (double)oscHz / (4096.0 * (prescale + 1)); }

void encodeChannel(int channel, uint16_t value, uint8_t out[4]) {
	if (value == 0) {
		out[0] = 0;
		out[1] = 0;
		out[2] = 0;
		out[3] = FULL_BIT; // full off wins over everything
		return;
	}
	if (value >= MAX_VALUE) {
		out[0] = 0;
		out[1] = FULL_BIT; // full on
		out[2] = 0;
		out[3] = 0;
		return;
	}
	const uint16_t on = phaseFor(channel);
	const uint16_t off = (uint16_t)((on + value) & 0x0FFF);
	out[0] = (uint8_t)(on & 0xFF);
	out[1] = (uint8_t)(on >> 8);
	out[2] = (uint8_t)(off & 0xFF);
	out[3] = (uint8_t)(off >> 8);
}

void encodeRange(const uint16_t *values, int first, int count, uint8_t *out) {
	for (int i = 0; i < count; i++) encodeChannel(first + i, values[first + i], out + 4 * i);
}

bool changedRange(const uint16_t *prev, const uint16_t *next, int n, int &first, int &last) {
	first = -1;
	last = -1;
	for (int i = 0; i < n; i++) {
		if (prev[i] != next[i]) {
			if (first < 0) first = i;
			last = i;
		}
	}
	return first >= 0;
}

} // namespace pca9685
} // namespace aq
