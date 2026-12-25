// Driver rev F: drive voltage control (ramp, limits, faults) and the TPS55289 / INA226 register math.
#include "core/drive.h"
#include "core/power_regs.h"

#include <unity.h>

#include <cmath>

using namespace aq;

void setUp() {}
void tearDown() {}

static DriveReading good(float vin = 15.0f, float vout = 12.0f) {
	DriveReading r;
	r.regOk = true;
	r.inOk = true;
	r.vin = vin;
	r.iin = 1;
	r.pin = vin;
	r.outOk = true;
	r.vout = vout;
	r.iout = 1.2f;
	r.pout = vout * 1.2f;
	return r;
}

static DriveConfig manual(float setV, float maxV = 13.0f) {
	DriveConfig c;
	c.mode = DriveMode::Manual;
	c.setV = setV;
	c.maxV = maxV;
	return c;
}

// ---------------------------------------------------------------- target / limits
static void test_target() {
	DriveConfig a;
	TEST_ASSERT_EQUAL_FLOAT(12.0f, driveTarget(a));
	a.setV = 13; // ignored in auto
	TEST_ASSERT_EQUAL_FLOAT(12.0f, driveTarget(a));
	TEST_ASSERT_EQUAL_FLOAT(12.6f, driveTarget(manual(12.6f)));
	TEST_ASSERT_EQUAL_FLOAT(13.0f, driveTarget(manual(13.4f)));        // above maxV
	TEST_ASSERT_EQUAL_FLOAT(13.4f, driveTarget(manual(13.4f, 13.5f))); // expert
	TEST_ASSERT_EQUAL_FLOAT(13.5f, driveTarget(manual(20.0f, 20.0f))); // never above 13.5
	TEST_ASSERT_EQUAL_FLOAT(12.0f, driveTarget(manual(5.0f)));         // never below 12
}

// ---------------------------------------------------------------- power-up sequence + ramp
static void test_enable_at_12_then_ramp() {
	DriveControl d;
	DrivePowerInfo info;
	const DriveConfig cfg = manual(12.5f);
	DriveCommand c = d.update(cfg, good(), 0, info);
	TEST_ASSERT_TRUE(c.setLimit);
	TEST_ASSERT_TRUE(c.setRef);
	TEST_ASSERT_EQUAL_FLOAT(12.0f, c.refV);
	TEST_ASSERT_TRUE(c.setEnable && c.enable);
	TEST_ASSERT_TRUE(d.enabled());
	TEST_ASSERT_TRUE(info.status == DriveStatus::Ramp);
	float last = 12.0f;
	int steps = 0;
	for (int i = 0; i < 20 && d.status() != DriveStatus::Ok; i++) {
		c = d.update(cfg, good(), 100 * (i + 1), info);
		TEST_ASSERT_TRUE(c.setRef);
		TEST_ASSERT_FALSE(c.setEnable);
		TEST_ASSERT_TRUE(c.refV - last <= DriveControl::RAMP_STEP_V + 1e-4f);
		last = c.refV;
		steps++;
	}
	TEST_ASSERT_EQUAL_INT(5, steps);
	TEST_ASSERT_EQUAL_FLOAT(12.5f, d.actV());
	TEST_ASSERT_EQUAL_FLOAT(12.5f, info.actV);
	TEST_ASSERT_EQUAL_FLOAT(12.5f, info.setV);
	TEST_ASSERT_TRUE(info.status == DriveStatus::Ok);
	// at target: no writes
	c = d.update(cfg, good(), 5000, info);
	TEST_ASSERT_FALSE(c.setRef || c.setEnable || c.setLimit);
	// back down to auto
	for (int i = 0; i < 10; i++) d.update(DriveConfig(), good(), 6000 + 100 * i, info);
	TEST_ASSERT_EQUAL_FLOAT(12.0f, d.actV());
}

static void test_limit_change_written() {
	DriveControl d;
	DrivePowerInfo info;
	DriveConfig cfg;
	d.update(cfg, good(), 0, info);
	cfg.iLimitA = 4;
	DriveCommand c = d.update(cfg, good(), 100, info);
	TEST_ASSERT_TRUE(c.setLimit);
	TEST_ASSERT_EQUAL_FLOAT(4.0f, c.iLimitA);
	cfg.iLimitA = 50;
	c = d.update(cfg, good(), 200, info);
	TEST_ASSERT_EQUAL_FLOAT(8.0f, c.iLimitA);
}

// ---------------------------------------------------------------- faults
static void test_under_voltage() {
	DriveControl d;
	DrivePowerInfo info;
	d.update(DriveConfig(), good(), 0, info);
	TEST_ASSERT_TRUE(d.enabled());
	DriveCommand c = d.update(DriveConfig(), good(8.5f), 100, info);
	TEST_ASSERT_TRUE(c.setEnable && !c.enable);
	TEST_ASSERT_FALSE(d.enabled());
	TEST_ASSERT_TRUE(info.status == DriveStatus::Fault);
	TEST_ASSERT_TRUE(info.fault == DriveFault::Uv);
	// 9.2 V: still under the recovery threshold
	c = d.update(DriveConfig(), good(9.2f), 10000, info);
	TEST_ASSERT_FALSE(d.enabled());
	TEST_ASSERT_FALSE(c.setEnable);
	// 12 V adapter: recovers at 12.0 V
	c = d.update(DriveConfig(), good(12.0f), 10100, info);
	TEST_ASSERT_TRUE(c.setEnable && c.enable);
	TEST_ASSERT_EQUAL_FLOAT(12.0f, c.refV);
	TEST_ASSERT_TRUE(info.fault == DriveFault::None);
}

static void test_regulator_faults_retry() {
	const uint8_t bits[] = {tps55289::STATUS_SCP, tps55289::STATUS_OCP, tps55289::STATUS_OVP};
	const DriveFault faults[] = {DriveFault::Scp, DriveFault::Ocp, DriveFault::Ovp};
	for (int i = 0; i < 3; i++) {
		DriveControl d;
		DrivePowerInfo info;
		const DriveConfig cfg = manual(13.0f);
		for (int k = 0; k < 20; k++) d.update(cfg, good(), 100 * k, info);
		TEST_ASSERT_EQUAL_FLOAT(13.0f, d.actV());
		DriveReading r = good();
		r.status = bits[i];
		DriveCommand c = d.update(cfg, r, 3000, info);
		TEST_ASSERT_TRUE(c.setEnable && !c.enable);
		TEST_ASSERT_TRUE(info.fault == faults[i]);
		// no retry before FAULT_RETRY_MS
		c = d.update(cfg, good(), 3000 + DriveControl::FAULT_RETRY_MS - 1, info);
		TEST_ASSERT_FALSE(d.enabled());
		// retry: back on at 12.0 V, then ramps again
		c = d.update(cfg, good(), 3000 + DriveControl::FAULT_RETRY_MS, info);
		TEST_ASSERT_TRUE(c.setEnable && c.enable);
		TEST_ASSERT_EQUAL_FLOAT(12.0f, c.refV);
		TEST_ASSERT_TRUE(info.status == DriveStatus::Ramp);
	}
}

static void test_i2c_fault() {
	DriveControl d;
	DrivePowerInfo info;
	d.update(DriveConfig(), good(), 0, info);
	DriveReading r;
	d.update(DriveConfig(), r, 100, info);
	TEST_ASSERT_TRUE(info.fault == DriveFault::I2c);
	TEST_ASSERT_FALSE(d.enabled());
	d.update(DriveConfig(), r, 10000, info); // still not answering
	TEST_ASSERT_FALSE(d.enabled());
	d.update(DriveConfig(), good(), 10100, info);
	TEST_ASSERT_TRUE(d.enabled());
}

static void test_missing_ina_still_runs() {
	DriveControl d;
	DrivePowerInfo info;
	DriveReading r;
	r.regOk = true; // no INA226 answers: regulator still works, telemetry null
	d.update(manual(12.2f), r, 0, info);
	TEST_ASSERT_TRUE(d.enabled());
	TEST_ASSERT_FALSE(info.hasIn || info.hasOut);
	d.update(manual(12.2f), r, 100, info);
	d.update(manual(12.2f), r, 200, info);
	TEST_ASSERT_TRUE(std::fabs((double)d.actV() - d.stripV()) < 1e-9);
	TEST_ASSERT_TRUE(std::fabs(d.stripV() - 12.2) < 1e-4);
}

static void test_strip_v_hysteresis() {
	DriveControl d;
	DrivePowerInfo info;
	d.update(DriveConfig(), good(15, 12.02f), 0, info); // enables (no reading used yet)
	d.update(DriveConfig(), good(15, 12.02f), 100, info);
	TEST_ASSERT_TRUE(std::fabs(d.stripV() - 12.0) < 1e-6);
	for (int i = 0; i < 20; i++) d.update(DriveConfig(), good(15, i % 2 ? 12.06f : 11.98f), 200 + i * 100, info);
	TEST_ASSERT_TRUE(std::fabs(d.stripV() - 12.0) < 1e-6); // jitter does not move it
	for (int i = 0; i < 40; i++) d.update(DriveConfig(), good(15, 11.7f), 3000 + i * 100, info); // sag
	TEST_ASSERT_TRUE(d.stripV() < 11.85); // follows within the hysteresis band
}

// ---------------------------------------------------------------- register math
static void test_tps_ref_code() {
	using namespace tps55289;
	const uint16_t c12 = refCode(12.0);
	TEST_ASSERT_EQUAL_UINT16(1519, c12); // (12 * 0.0752 - 0.045) / 0.0005645
	TEST_ASSERT_TRUE(std::fabs(refVolts(c12) - 12.0) < 0.004);
	TEST_ASSERT_TRUE(std::fabs(refVolts(refCode(13.5)) - 13.5) < 0.004);
	TEST_ASSERT_TRUE(refCode(13.5) < REF_MAX_CODE);
	TEST_ASSERT_EQUAL_UINT16(REF_MAX_CODE, refCode(30));
	TEST_ASSERT_EQUAL_UINT16(0, refCode(0));
	// 0.1 V ramp step = about 13 codes
	TEST_ASSERT_EQUAL_INT(13, (int)refCode(12.1) - (int)c12);
}

static void test_tps_ilimit() {
	using namespace tps55289;
	TEST_ASSERT_EQUAL_HEX8(0x80 | 60, iLimitReg(6.0));  // 6 A x 5 mOhm = 30 mV = 60 x 0.5 mV
	TEST_ASSERT_EQUAL_HEX8(0x80 | 80, iLimitReg(8.0));
	TEST_ASSERT_EQUAL_HEX8(0x80 | 127, iLimitReg(100.0));
	TEST_ASSERT_EQUAL_HEX8(0x80, iLimitReg(0));
}

static void test_ina226_math() {
	using namespace ina226;
	TEST_ASSERT_EQUAL_UINT16(4096, calibration()); // 0.00512 / (250 uA x 5 mOhm)
	TEST_ASSERT_EQUAL_HEX16(0x4927, CONFIG_VALUE);
	TEST_ASSERT_TRUE(std::fabs(busVolts(9600) - 12.0) < 1e-9);
	TEST_ASSERT_TRUE(std::fabs(currentAmps(4000) - 1.0) < 1e-9);
	TEST_ASSERT_TRUE(std::fabs(currentAmps(-400) + 0.1) < 1e-9);
	TEST_ASSERT_TRUE(std::fabs(powerWatts(1920) - 12.0) < 1e-9);
	TEST_ASSERT_TRUE(32767 * CURRENT_LSB_A >= 8.0); // 8 A full scale
}

static void test_address_table() {
	TEST_ASSERT_EQUAL_HEX8(0x40, addr::pca9685(0));
	TEST_ASSERT_EQUAL_HEX8(0x45, addr::inaOut(1));
	TEST_ASSERT_EQUAL_HEX8(0x4B, addr::lm75(3));
	TEST_ASSERT_EQUAL_HEX8(0x4F, addr::inaIn(3));
	TEST_ASSERT_EQUAL_HEX8(0x75, addr::tps(0));
	TEST_ASSERT_EQUAL_HEX8(0x74, addr::tps(1));
	TEST_ASSERT_EQUAL_HEX8(0, addr::tps(2));
}

int main(int, char **) {
	UNITY_BEGIN();
	RUN_TEST(test_target);
	RUN_TEST(test_enable_at_12_then_ramp);
	RUN_TEST(test_limit_change_written);
	RUN_TEST(test_under_voltage);
	RUN_TEST(test_regulator_faults_retry);
	RUN_TEST(test_i2c_fault);
	RUN_TEST(test_missing_ina_still_runs);
	RUN_TEST(test_strip_v_hysteresis);
	RUN_TEST(test_tps_ref_code);
	RUN_TEST(test_tps_ilimit);
	RUN_TEST(test_ina226_math);
	RUN_TEST(test_address_table);
	return UNITY_END();
}
