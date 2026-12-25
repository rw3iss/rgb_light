#include "drive.h"

#include "power_regs.h"

#include <algorithm>
#include <cmath>

namespace aq {

float driveTarget(const DriveConfig &cfg) {
	if (cfg.mode == DriveMode::Auto) return DRIVE_NOMINAL_V;
	const float hi = std::min(std::max(cfg.maxV, DRIVE_NOMINAL_V), DRIVE_ABS_MAX_V);
	return std::min(std::max(cfg.setV, DRIVE_NOMINAL_V), hi);
}

void DriveControl::reset() { *this = DriveControl(); }

double DriveControl::stripV() const { return hasOut_ && engineV_ > 0 ? engineV_ : (double)actV_; }

DriveCommand DriveControl::update(const DriveConfig &cfg, const DriveReading &r, uint64_t nowMs,
                                  DrivePowerInfo &info) {
	DriveCommand cmd;
	const float target = driveTarget(cfg);

	// ---- telemetry
	info.hasIn = r.inOk;
	if (r.inOk) {
		info.vin = r.vin;
		info.iin = r.iin;
		info.pin = r.pin;
	}
	info.hasOut = r.outOk;
	if (r.outOk) {
		info.vout = r.vout;
		info.iout = r.iout;
		info.pout = r.pout;
	}
	hasOut_ = r.outOk && enabled_;
	if (hasOut_) {
		voutFilt_ = voutFilt_ < 0 ? r.vout : voutFilt_ + 0.25 * (r.vout - voutFilt_);
		if (engineV_ < 0 || std::fabs(voutFilt_ - engineV_) >= ENGINE_V_HYST) engineV_ = std::round(voutFilt_ * 20) / 20;
	} else {
		voutFilt_ = -1;
		engineV_ = -1;
	}

	// ---- fault detection (latches; outputs off)
	DriveFault f = DriveFault::None;
	if (!r.regOk) f = DriveFault::I2c;
	else if (r.status & tps55288::STATUS_SCP) f = DriveFault::Scp;
	else if (r.status & tps55288::STATUS_OCP) f = DriveFault::Ocp;
	else if (r.status & tps55288::STATUS_OVP) f = DriveFault::Ovp;
	else if (r.inOk && r.vin < DRIVE_MIN_VIN) f = DriveFault::Uv;
	if (f != DriveFault::None && status_ != DriveStatus::Fault) {
		fault_ = f;
		status_ = DriveStatus::Fault;
		faultMs_ = nowMs;
		cmd.setEnable = true; // always write OE = 0 (cheap, and safe if the state is out of sync)
		cmd.enable = false;
		enabled_ = false;
		actV_ = DRIVE_NOMINAL_V;
		hasOut_ = false;
		engineV_ = -1;
	}

	if (status_ == DriveStatus::Fault) {
		bool clear;
		if (fault_ == DriveFault::Uv) clear = r.regOk && (!r.inOk || r.vin >= UV_RECOVER_V);
		else clear = f == DriveFault::None && nowMs - faultMs_ >= FAULT_RETRY_MS;
		if (!clear) {
			info.setV = target;
			info.actV = actV_;
			info.status = status_;
			info.fault = fault_;
			return cmd;
		}
		fault_ = DriveFault::None;
		status_ = DriveStatus::Off;
	}

	// ---- current limit (config change or first enable)
	const float lim = std::min(std::max(cfg.iLimitA, 1.0f), 8.0f);
	if (lim != limitA_ || !enabled_) {
		cmd.setLimit = true;
		cmd.iLimitA = lim;
		limitA_ = lim;
	}

	// ---- enable at 12.0 V first, then ramp in RAMP_STEP_V steps
	if (!enabled_) {
		actV_ = DRIVE_NOMINAL_V;
		cmd.setRef = true;
		cmd.refV = actV_;
		cmd.setEnable = true;
		cmd.enable = true;
		enabled_ = true;
	} else if (std::fabs(target - actV_) > 1e-4f) {
		const float step = std::min(std::max(target - actV_, -RAMP_STEP_V), RAMP_STEP_V);
		actV_ = std::fabs(target - (actV_ + step)) < 1e-4f ? target : actV_ + step;
		cmd.setRef = true;
		cmd.refV = actV_;
	}
	actV_ = std::min(actV_, DRIVE_ABS_MAX_V);
	cmd.refV = std::min(cmd.refV, DRIVE_ABS_MAX_V);
	status_ = std::fabs(target - actV_) > 1e-4f ? DriveStatus::Ramp : DriveStatus::Ok;

	info.setV = target;
	info.actV = actV_;
	info.status = status_;
	info.fault = fault_;
	return cmd;
}

// ---------------------------------------------------------------- power_regs.h math
namespace tps55288 {
uint16_t refCode(double vout, uint8_t intfb) {
	const double vref = vout * INTFB_RATIO[intfb & VOUT_FS_INTFB_MASK];
	const double code = std::round((vref - REF_OFFSET_V) / REF_STEP_V);
	return (uint16_t)std::min(std::max(code, 0.0), (double)REF_MAX_CODE);
}
double refVolts(uint16_t code, uint8_t intfb) {
	return (REF_OFFSET_V + code * REF_STEP_V) / INTFB_RATIO[intfb & VOUT_FS_INTFB_MASK];
}
uint8_t iLimitReg(double amps, double rsense) {
	const double code = std::floor(amps * rsense / ILIMIT_STEP_V + 1e-9);
	return (uint8_t)(IOUT_LIMIT_EN | (uint8_t)std::min(std::max(code, 0.0), (double)ILIMIT_MAX_CODE));
}
} // namespace tps55288

namespace ina226 {
uint16_t calibration(double currentLsbA, double rshunt) {
	return (uint16_t)std::min(std::round(0.00512 / (currentLsbA * rshunt)), 65535.0);
}
double busVolts(uint16_t raw) { return raw * BUS_LSB_V; }
double currentAmps(int16_t raw, double currentLsbA) { return raw * currentLsbA; }
double powerWatts(uint16_t raw, double currentLsbA) { return raw * 25.0 * currentLsbA; }
} // namespace ina226

} // namespace aq
