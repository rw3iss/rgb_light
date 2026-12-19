#include "sensors.h"

#include "core/timeutil.h"
#include "i2c_bus.h"
#include "pins.h"

namespace aq {

namespace lm75 {
bool read(uint8_t addr, float &tempC) {
	uint8_t b[2];
	if (!i2c::read(addr, 0x00, b, 2)) return false;
	const int16_t raw = (int16_t)((b[0] << 8) | b[1]);
	tempC = (raw >> 5) * 0.125f; // LM75B: 11-bit two's complement
	return true;
}
} // namespace lm75

namespace pcf8563 {

constexpr uint8_t REG_CONTROL1 = 0x00;
constexpr uint8_t REG_SECONDS = 0x02;
constexpr uint8_t REG_CLKOUT = 0x0D;

bool begin() {
	const uint8_t ctrl[2] = {0x00, 0x00}; // normal mode; no alarm / timer interrupts
	if (!i2c::write(PCF8563_ADDR, REG_CONTROL1, ctrl, 2)) return false;
	return i2c::writeByte(PCF8563_ADDR, REG_CLKOUT, 0x00); // CLKOUT off
}

bool read(int64_t &epoch, bool &valid) {
	uint8_t r[7];
	if (!i2c::read(PCF8563_ADDR, REG_SECONDS, r, sizeof r)) return false;
	CivilTime t;
	valid = (r[0] & 0x80) == 0;
	t.second = fromBcd(r[0] & 0x7F);
	t.minute = fromBcd(r[1] & 0x7F);
	t.hour = fromBcd(r[2] & 0x3F);
	t.day = fromBcd(r[3] & 0x3F);
	t.month = fromBcd(r[5] & 0x1F);
	t.year = 2000 + fromBcd(r[6]);
	if (t.month < 1 || t.month > 12 || t.day < 1 || t.day > 31 || t.hour > 23 || t.minute > 59 || t.second > 59)
		valid = false;
	epoch = epochFromCivil(t);
	if (epoch < MIN_VALID_EPOCH) valid = false;
	return true;
}

bool write(int64_t epoch) {
	const CivilTime t = civilFromEpoch(epoch);
	if (t.year < 2000 || t.year > 2099) return false;
	const uint8_t r[7] = {toBcd(t.second), toBcd(t.minute), toBcd(t.hour), toBcd(t.day),
	                      (uint8_t)t.weekday,  toBcd(t.month),  toBcd(t.year - 2000)};
	return i2c::write(PCF8563_ADDR, REG_SECONDS, r, sizeof r);
}

} // namespace pcf8563
} // namespace aq
