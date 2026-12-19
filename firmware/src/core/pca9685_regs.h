// PCA9685 register map and frame encoding (pure C++; the I2C transfer lives in hal/pca9685).
#pragma once

#include <cstdint>

namespace aq {
namespace pca9685 {

constexpr uint8_t BASE_ADDR = 0x40;
constexpr int CHANNELS = 16;
constexpr uint32_t OSC_HZ = 25000000;

constexpr uint8_t REG_MODE1 = 0x00;
constexpr uint8_t REG_MODE2 = 0x01;
constexpr uint8_t REG_LED0_ON_L = 0x06;
constexpr uint8_t REG_ALL_LED_ON_L = 0xFA;
constexpr uint8_t REG_PRE_SCALE = 0xFE;

constexpr uint8_t MODE1_RESTART = 0x80;
constexpr uint8_t MODE1_AI = 0x20; // register auto-increment
constexpr uint8_t MODE1_SLEEP = 0x10;
constexpr uint8_t MODE1_ALLCALL = 0x01;
constexpr uint8_t MODE2_OUTDRV = 0x04; // totem pole; OUTNE = 00 -> outputs low while /OE is high

constexpr uint8_t FULL_BIT = 0x10; // bit 4 of LEDn_ON_H / LEDn_OFF_H
constexpr uint16_t MAX_VALUE = 4095;

/** PRE_SCALE value for a PWM frequency: round(osc / (4096 * hz)) - 1, clamped to 3..255. */
uint8_t prescaleFor(uint32_t hz, uint32_t oscHz = OSC_HZ);
/** Actual PWM frequency produced by a prescale value. */
double frequencyFor(uint8_t prescale, uint32_t oscHz = OSC_HZ);

/** Turn-on phase of an output (staggered by 256 counts so the 16 outputs do not switch together). */
inline uint16_t phaseFor(int channel) { return (uint16_t)((channel * 256) & 0x0FFF); }

/** Encode one output's 4 LEDn registers (ON_L, ON_H, OFF_L, OFF_H). 0 = full off, >= 4095 = full on. */
void encodeChannel(int channel, uint16_t value, uint8_t out[4]);

/** Encode `count` outputs starting at `first` into out (4 bytes each, register order). */
void encodeRange(const uint16_t *values, int first, int count, uint8_t *out);

/**
 * Smallest contiguous range [first, last] of outputs that differ between prev and next.
 * Returns false when nothing changed (then one I2C write can be skipped entirely).
 */
bool changedRange(const uint16_t *prev, const uint16_t *next, int n, int &first, int &last);

/** Register address of output n's LEDn_ON_L. */
inline uint8_t ledRegister(int channel) { return (uint8_t)(REG_LED0_ON_L + 4 * channel); }

} // namespace pca9685
} // namespace aq
