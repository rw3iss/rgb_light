// Driver rev F power parts: I2C address table, TPS55289 + INA226 register maps and the pure
// conversion math (REF code, current-limit code, INA226 calibration). The I2C transfers live in
// hal/power.cpp; everything here is native-testable.
//
// !! VERIFY AGAINST THE DATASHEETS BEFORE THE FIRST POWER-UP !!
//   TPS55289: TI SLVSGA9A (register map). Checked against the datasheet by the board design (rev F);
//             address, bit position, the REF DAC step / offset and the INTFB ratios.
//   INA226:   TI SBOS547 (section 7.6). Checked values are the well-known ones (ID 0x5449,
//             2.5 uV shunt LSB, 1.25 mV bus LSB, CAL = 0.00512 / (I_LSB * R_shunt)).
#pragma once

#include <cstdint>

namespace aq {

// ---------------------------------------------------------------- I2C address table (per module index i)
namespace addr {
constexpr uint8_t PCA9685_BASE = 0x40; // 0x40 + i  (rev E + F)
constexpr uint8_t INA_OUT_BASE = 0x44; // 0x44 + i  (rev F) strip rail V / I
constexpr uint8_t LM75_BASE = 0x48;    // 0x48 + i  (rev E + F) board temperature
constexpr uint8_t INA_IN_BASE = 0x4C;  // 0x4C + i  (rev F) input V / I
constexpr uint8_t TPS_BASE = 0x75;     // 0x75 - i  (rev F) buck-boost: MODE pin = ADDR0 jumper (open = 0x75); index 0..TPS_MAX_INDEX only
constexpr int TPS_MAX_INDEX = 1;       // the TPS55289 has two addresses (0x74 / 0x75)

constexpr uint8_t pca9685(int i) { return (uint8_t)(PCA9685_BASE + i); }
constexpr uint8_t inaOut(int i) { return (uint8_t)(INA_OUT_BASE + i); }
constexpr uint8_t lm75(int i) { return (uint8_t)(LM75_BASE + i); }
constexpr uint8_t inaIn(int i) { return (uint8_t)(INA_IN_BASE + i); }
/** 0 = this module index cannot have a regulator. */
constexpr uint8_t tps(int i) { return i >= 0 && i <= TPS_MAX_INDEX ? (uint8_t)(TPS_BASE - i) : 0; }
} // namespace addr

// ---------------------------------------------------------------- TPS55289 (36 V 16 A buck-boost)
namespace tps55289 {
// registers (8-bit)
constexpr uint8_t REG_REF_LSB = 0x00;    // REF[7:0]
constexpr uint8_t REG_REF_MSB = 0x01;    // REF[10:8] in bits 2:0
constexpr uint8_t REG_IOUT_LIMIT = 0x02; // bit 7 enable, bits 6:0 limit code (0.5 mV / LSB across ISP-ISN)
constexpr uint8_t REG_VOUT_SR = 0x03;    // bits 5:4 OCP delay, bits 1:0 slew rate
constexpr uint8_t REG_VOUT_FS = 0x04;    // bit 7 FB (0 = internal), bits 1:0 INTFB ratio
constexpr uint8_t REG_CDC = 0x05;        // bits 7:5 SC / OCP / OVP status masks, bits 2:0 cable comp
constexpr uint8_t REG_MODE = 0x06;       // bit 7 OE, bit 5 HICCUP, bit 4 DISCHG, bit 1 PFM ...
constexpr uint8_t REG_STATUS = 0x07;     // bit 7 SCP, bit 6 OCP, bit 5 OVP (clear on read), bits 1:0 mode

constexpr uint8_t IOUT_LIMIT_EN = 0x80;
constexpr uint8_t VOUT_FS_INTFB_MASK = 0x03;
/** INTFB codes -> internal feedback ratio VREF / VOUT. */
constexpr double INTFB_RATIO[4] = {0.2256, 0.1128, 0.0752, 0.0564};
/** Used code: ratio 0.0752 -> VOUT 0.6..15.96 V, 7.5 mV per REF step (12..13.5 V fits with margin). */
constexpr uint8_t INTFB_CODE = 0x02;
constexpr uint8_t VOUT_SR_1MV25 = 0x00; // 1.25 mV/us (slowest; firmware ramps in 0.1 V steps too)
constexpr uint8_t MODE_OE = 0x80;
constexpr uint8_t MODE_HICCUP = 0x20;
constexpr uint8_t MODE_DISCHG = 0x10;
/** MODE value with the output off / on: hiccup short-circuit protection + output discharge. */
constexpr uint8_t MODE_OFF = MODE_HICCUP | MODE_DISCHG;
constexpr uint8_t MODE_ON = MODE_OFF | MODE_OE;
constexpr uint8_t STATUS_SCP = 0x80;
constexpr uint8_t STATUS_OCP = 0x40;
constexpr uint8_t STATUS_OVP = 0x20;

// REF DAC: VREF = REF_OFFSET_V + code * REF_STEP_V, code 0..2047
constexpr double REF_OFFSET_V = 0.045;
constexpr double REF_STEP_V = 0.0005645;
constexpr uint16_t REF_MAX_CODE = 2047;

/** Current-sense resistor between ISP and ISN (ohm). Board value TBD: set it to the fitted part. */
constexpr double RSENSE_OHM = 0.005;
constexpr double ILIMIT_STEP_V = 0.0005; // per IOUT_LIMIT code
constexpr uint8_t ILIMIT_MAX_CODE = 127;

/** REF code for an output voltage with the INTFB ratio in use (rounded, clamped 0..2047). */
uint16_t refCode(double vout, uint8_t intfb = INTFB_CODE);
/** Output voltage produced by a REF code. */
double refVolts(uint16_t code, uint8_t intfb = INTFB_CODE);
/** IOUT_LIMIT register value (enable bit set) for a current limit in amps. */
uint8_t iLimitReg(double amps, double rsense = RSENSE_OHM);
} // namespace tps55289

// ---------------------------------------------------------------- INA226 (bus V / current / power monitor)
namespace ina226 {
// registers (16-bit, MSB first)
constexpr uint8_t REG_CONFIG = 0x00;
constexpr uint8_t REG_SHUNT = 0x01; // signed, 2.5 uV / LSB
constexpr uint8_t REG_BUS = 0x02;   // 1.25 mV / LSB
constexpr uint8_t REG_POWER = 0x03; // 25 x current LSB
constexpr uint8_t REG_CURRENT = 0x04; // signed, current LSB
constexpr uint8_t REG_CAL = 0x05;
constexpr uint8_t REG_MASK = 0x06;
constexpr uint8_t REG_ALERT = 0x07;
constexpr uint8_t REG_MFG_ID = 0xFE;
constexpr uint8_t REG_DIE_ID = 0xFF;
constexpr uint16_t MFG_ID = 0x5449; // "TI"
constexpr uint16_t DIE_ID = 0x2260; // INA226 (upper 12 bits 0x226, revision in bits 3:0)

constexpr double BUS_LSB_V = 0.00125;
constexpr double SHUNT_LSB_V = 0.0000025;

/** Shunt resistor (ohm) on both INA226s of a rev F driver. */
constexpr double RSHUNT_OHM = 0.005;
/** Current LSB (A): 8 A full scale / 2^15 = 244 uA, rounded up to 250 uA. */
constexpr double CURRENT_LSB_A = 0.00025;
/** AVG 16, VBUSCT 1.1 ms, VSHCT 1.1 ms, shunt + bus continuous: one result every ~35 ms. */
constexpr uint16_t CONFIG_VALUE = 0x4000 | (0x4 << 9) | (0x4 << 6) | (0x4 << 3) | 0x7;

/** CAL register value = 0.00512 / (I_LSB x R_shunt), rounded. */
uint16_t calibration(double currentLsbA = CURRENT_LSB_A, double rshunt = RSHUNT_OHM);
double busVolts(uint16_t raw);
double currentAmps(int16_t raw, double currentLsbA = CURRENT_LSB_A);
double powerWatts(uint16_t raw, double currentLsbA = CURRENT_LSB_A);
} // namespace ina226

} // namespace aq
