#include "power.h"

#include "core/power_regs.h"
#include "i2c_bus.h"

namespace aq {

namespace tps55288hal {
using namespace tps55288;

bool probe(uint8_t addr) {
	if (!addr || !i2c::probe(addr)) return false;
	uint8_t mode = 0;
	return i2c::read(addr, REG_MODE, &mode, 1);
}

bool begin(uint8_t addr) {
	return i2c::writeByte(addr, REG_MODE, MODE_OFF) && i2c::writeByte(addr, REG_VOUT_FS, INTFB_CODE) &&
	       i2c::writeByte(addr, REG_VOUT_SR, VOUT_SR_1MV25) && setVoltage(addr, 12.0);
}

bool readStatus(uint8_t addr, uint8_t &status) { return i2c::read(addr, REG_STATUS, &status, 1); }

bool setVoltage(uint8_t addr, double vout) {
	const uint16_t code = refCode(vout);
	const uint8_t b[2] = {(uint8_t)(code & 0xFF), (uint8_t)((code >> 8) & 0x07)}; // LSB, then MSB
	return i2c::write(addr, REG_REF_LSB, b, 2);
}

bool setCurrentLimit(uint8_t addr, double amps) { return i2c::writeByte(addr, REG_IOUT_LIMIT, iLimitReg(amps)); }

bool setEnabled(uint8_t addr, bool on) { return i2c::writeByte(addr, REG_MODE, on ? MODE_ON : MODE_OFF); }
} // namespace tps55288hal

namespace ina226hal {
using namespace ina226;

static bool read16(uint8_t addr, uint8_t reg, uint16_t &v) {
	uint8_t b[2];
	if (!i2c::read(addr, reg, b, 2)) return false;
	v = (uint16_t)((b[0] << 8) | b[1]);
	return true;
}

static bool write16(uint8_t addr, uint8_t reg, uint16_t v) {
	const uint8_t b[2] = {(uint8_t)(v >> 8), (uint8_t)(v & 0xFF)};
	return i2c::write(addr, reg, b, 2);
}

bool begin(uint8_t addr) {
	uint16_t id = 0;
	if (!i2c::probe(addr) || !read16(addr, REG_MFG_ID, id) || id != MFG_ID) return false;
	return write16(addr, REG_CONFIG, CONFIG_VALUE) && write16(addr, REG_CAL, calibration());
}

bool read(uint8_t addr, float &volts, float &amps, float &watts) {
	uint16_t bus = 0, cur = 0, pw = 0;
	if (!read16(addr, REG_BUS, bus) || !read16(addr, REG_CURRENT, cur) || !read16(addr, REG_POWER, pw)) return false;
	volts = (float)busVolts(bus);
	amps = (float)currentAmps((int16_t)cur);
	watts = (float)powerWatts(pw);
	return true;
}
} // namespace ina226hal

} // namespace aq
