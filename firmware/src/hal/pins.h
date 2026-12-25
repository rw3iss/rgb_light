// Brain rev A pin map — see docs/PINMAP.md.
#pragma once

#include "core/power_regs.h"

#include <cstdint>

namespace aq {
namespace pins {

constexpr int I2C_SDA = 2;
constexpr int I2C_SCL = 8;
constexpr int BUS_OE_N = 7; // PCA9685 /OE on every module; pulled up = outputs off
constexpr int BTN_POWER = 0;
constexpr int BTN_MODE = 1;
constexpr int BTN_UP = 3;
constexpr int BTN_DOWN = 4;
constexpr int BTN_BOOT = 9; // boot strap; user button after boot
constexpr int LED_STATUS = 5;
constexpr int LED_NET = 6;
constexpr int RTC_INT_N = 10;

} // namespace pins

constexpr uint8_t LM75_BASE_ADDR = addr::LM75_BASE; // module bus address table: core/power_regs.h
constexpr uint8_t PCF8563_ADDR = 0x51;

} // namespace aq
