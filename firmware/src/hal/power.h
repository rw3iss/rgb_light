// Driver rev F power parts on the module bus: TPS55288 buck-boost (strip rail) and the two INA226
// monitors (input, strip rail). Register maps and math: core/power_regs.h.
#pragma once

#include <cstdint>

namespace aq {

namespace tps55288hal {
/** True if a TPS55288 answers at addr (ACK + MODE register readable). */
bool probe(uint8_t addr);
/** Output off, internal feedback, slowest slew, REF = 12.0 V. */
bool begin(uint8_t addr);
bool readStatus(uint8_t addr, uint8_t &status);
bool setVoltage(uint8_t addr, double vout);
bool setCurrentLimit(uint8_t addr, double amps);
bool setEnabled(uint8_t addr, bool on);
} // namespace tps55288hal

namespace ina226hal {
/** Check the manufacturer ID, write the configuration and the calibration. */
bool begin(uint8_t addr);
/** Bus voltage (V), current (A), power (W). */
bool read(uint8_t addr, float &volts, float &amps, float &watts);
} // namespace ina226hal

} // namespace aq
