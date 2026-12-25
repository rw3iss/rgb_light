// Driver rev F strip-voltage control (pure C++, native-tested). One DriveControl per regulated module.
// The HAL reads the TPS55288 STATUS + both INA226s, calls update(), then writes what the returned
// command asks for (current limit, REF, output enable; in that order).
#pragma once

#include "types.h"

#include <cstdint>

namespace aq {

/** Strip voltage the config asks for: auto = 12.0 V; manual = setV clamped to 12.0..min(maxV, 13.5). */
float driveTarget(const DriveConfig &cfg);

struct DriveReading {
	bool regOk = false;  // TPS55288 STATUS read ok
	uint8_t status = 0;  // TPS55288 STATUS register
	bool inOk = false;   // INA226 IN
	float vin = 0, iin = 0, pin = 0;
	bool outOk = false;  // INA226 OUT
	float vout = 0, iout = 0, pout = 0;
};

struct DriveCommand {
	bool setLimit = false;
	float iLimitA = 0;
	bool setRef = false;
	float refV = DRIVE_NOMINAL_V;
	bool setEnable = false;
	bool enable = false;
};

class DriveControl {
public:
	static constexpr float RAMP_STEP_V = 0.1f;   // per update() (DRIVE_POLL_MS)
	static constexpr float UV_RECOVER_V = 9.5f;  // input must come back above this after an under-voltage
	static constexpr uint32_t FAULT_RETRY_MS = 5000;
	static constexpr float ENGINE_V_HYST = 0.1f; // engine voltage follows the measured vout with this hysteresis

	/** Forget everything (module (re)detected): output off, next update() enables at 12.0 V. */
	void reset();
	/** One control step. `info` receives the telemetry + status. */
	DriveCommand update(const DriveConfig &cfg, const DriveReading &r, uint64_t nowMs, DrivePowerInfo &info);

	bool enabled() const { return enabled_; }
	float actV() const { return actV_; }
	DriveStatus status() const { return status_; }
	DriveFault fault() const { return fault_; }
	/** Strip voltage for the engine (color balance + watts): measured vout with hysteresis, else actV. */
	double stripV() const;

private:
	bool enabled_ = false;
	float actV_ = DRIVE_NOMINAL_V;
	float limitA_ = -1;
	DriveStatus status_ = DriveStatus::Off;
	DriveFault fault_ = DriveFault::None;
	uint64_t faultMs_ = 0;
	double voutFilt_ = -1;
	double engineV_ = -1;
	bool hasOut_ = false;
};

} // namespace aq
