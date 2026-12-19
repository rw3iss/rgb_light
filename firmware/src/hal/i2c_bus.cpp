#include "i2c_bus.h"

#include "pins.h"

#include <Wire.h>

namespace aq {
namespace i2c {

void begin(uint32_t hz) {
	Wire.begin(pins::I2C_SDA, pins::I2C_SCL, hz);
	Wire.setTimeOut(20);
}

void setClock(uint32_t hz) { Wire.setClock(hz); }

bool probe(uint8_t addr) {
	Wire.beginTransmission(addr);
	return Wire.endTransmission() == 0;
}

bool write(uint8_t addr, uint8_t reg, const uint8_t *data, size_t len) {
	Wire.beginTransmission(addr);
	Wire.write(reg);
	if (len) Wire.write(data, len);
	return Wire.endTransmission() == 0;
}

bool writeByte(uint8_t addr, uint8_t reg, uint8_t value) { return write(addr, reg, &value, 1); }

bool read(uint8_t addr, uint8_t reg, uint8_t *data, size_t len) {
	Wire.beginTransmission(addr);
	Wire.write(reg);
	if (Wire.endTransmission(false) != 0) return false;
	if (Wire.requestFrom(addr, (uint8_t)len) != len) return false;
	for (size_t i = 0; i < len; i++) data[i] = (uint8_t)Wire.read();
	return true;
}

} // namespace i2c
} // namespace aq
