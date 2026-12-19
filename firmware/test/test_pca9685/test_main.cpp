// PCA9685 register math and frame encoding.
#include "core/pca9685_regs.h"

#include <unity.h>

#include <cmath>
#include <initializer_list>

using namespace aq::pca9685;

void setUp() {}
void tearDown() {}

static int expectedPrescale(double hz) { return (int)std::floor(25e6 / (4096.0 * hz) + 0.5) - 1; }

static void test_prescale_known() {
	TEST_ASSERT_EQUAL_UINT8(3, prescaleFor(1500));
	TEST_ASSERT_EQUAL_UINT8(5, prescaleFor(1000));
	TEST_ASSERT_EQUAL_UINT8(30, prescaleFor(200));
	TEST_ASSERT_EQUAL_UINT8(121, prescaleFor(50));
	TEST_ASSERT_EQUAL_UINT8(253, prescaleFor(24));
}

static void test_prescale_formula() {
	for (uint32_t hz : {24u, 50u, 100u, 200u, 400u, 1000u, 1200u}) {
		TEST_ASSERT_EQUAL_INT_MESSAGE(expectedPrescale(hz), prescaleFor(hz), "formula");
	}
}

static void test_prescale_clamp() {
	TEST_ASSERT_EQUAL_UINT8(3, prescaleFor(5000));
	TEST_ASSERT_EQUAL_UINT8(255, prescaleFor(1));
	TEST_ASSERT_EQUAL_UINT8(255, prescaleFor(0));
}

static void test_frequency_inverse() {
	for (uint32_t hz : {24u, 50u, 200u, 1000u, 1500u}) {
		const double actual = frequencyFor(prescaleFor(hz));
		TEST_ASSERT_TRUE_MESSAGE(std::fabs(actual - hz) <= hz * 0.05, "frequency within 5%");
	}
	TEST_ASSERT_TRUE(std::fabs(25e6 / (4096.0 * 4) - frequencyFor(3)) < 0.01);
}

static void test_encode_off_and_on() {
	uint8_t o[4];
	encodeChannel(5, 0, o);
	TEST_ASSERT_EQUAL_UINT8(0x10, o[3]);
	TEST_ASSERT_EQUAL_UINT8(0, o[1]);
	encodeChannel(5, 4095, o);
	TEST_ASSERT_EQUAL_UINT8(0x10, o[1]);
	TEST_ASSERT_EQUAL_UINT8(0, o[3]);
	encodeChannel(5, 9000, o); // above range = full on
	TEST_ASSERT_EQUAL_UINT8(0x10, o[1]);
}

static void test_encode_mid() {
	for (int ch = 0; ch < 16; ch++) {
		for (uint16_t v : {1, 100, 2048, 3000, 4094}) {
			uint8_t o[4];
			encodeChannel(ch, v, o);
			const uint16_t on = (uint16_t)(o[0] | (o[1] << 8));
			const uint16_t off = (uint16_t)(o[2] | (o[3] << 8));
			TEST_ASSERT_EQUAL_UINT16(phaseFor(ch), on);
			TEST_ASSERT_EQUAL_UINT16((phaseFor(ch) + v) & 0xFFF, off);
			TEST_ASSERT_EQUAL_UINT16(v, (uint16_t)((off - on) & 0xFFF));
			TEST_ASSERT_EQUAL_UINT8(0, o[1] & 0xF0);
			TEST_ASSERT_EQUAL_UINT8(0, o[3] & 0xF0);
		}
	}
}

static void test_encode_wraparound() {
	uint8_t o[4];
	encodeChannel(15, 3000, o); // ON = 3840, OFF = 6840 & 0xFFF = 2744
	TEST_ASSERT_EQUAL_UINT16(3840, (uint16_t)(o[0] | (o[1] << 8)));
	TEST_ASSERT_EQUAL_UINT16(2744, (uint16_t)(o[2] | (o[3] << 8)));
}

static void test_encode_range() {
	uint16_t vals[16] = {};
	vals[2] = 0;
	vals[3] = 4095;
	vals[4] = 1000;
	uint8_t buf[12];
	encodeRange(vals, 2, 3, buf);
	uint8_t ref[4];
	for (int i = 0; i < 3; i++) {
		encodeChannel(2 + i, vals[2 + i], ref);
		TEST_ASSERT_EQUAL_UINT8_ARRAY(ref, buf + 4 * i, 4);
	}
}

static void test_changed_range() {
	uint16_t a[16] = {}, b[16] = {};
	int f = 99, l = 99;
	TEST_ASSERT_FALSE(changedRange(a, b, 16, f, l));
	b[7] = 5;
	TEST_ASSERT_TRUE(changedRange(a, b, 16, f, l));
	TEST_ASSERT_EQUAL_INT(7, f);
	TEST_ASSERT_EQUAL_INT(7, l);
	b[0] = 1;
	b[15] = 1;
	TEST_ASSERT_TRUE(changedRange(a, b, 16, f, l));
	TEST_ASSERT_EQUAL_INT(0, f);
	TEST_ASSERT_EQUAL_INT(15, l);
}

static void test_led_register_and_full_write() {
	TEST_ASSERT_EQUAL_UINT8(6, ledRegister(0));
	for (int n = 0; n < 16; n++) TEST_ASSERT_EQUAL_UINT8(6 + 4 * n, ledRegister(n));
	TEST_ASSERT_EQUAL_UINT8(0x06 + 63, ledRegister(15) + 3);
	uint16_t vals[16] = {};
	uint8_t buf[CHANNELS * 4];
	encodeRange(vals, 0, CHANNELS, buf);
	TEST_ASSERT_EQUAL_INT(64, (int)sizeof buf);
}

int main(int, char **) {
	UNITY_BEGIN();
	RUN_TEST(test_prescale_known);
	RUN_TEST(test_prescale_formula);
	RUN_TEST(test_prescale_clamp);
	RUN_TEST(test_frequency_inverse);
	RUN_TEST(test_encode_off_and_on);
	RUN_TEST(test_encode_mid);
	RUN_TEST(test_encode_wraparound);
	RUN_TEST(test_encode_range);
	RUN_TEST(test_changed_range);
	RUN_TEST(test_led_register_and_full_write);
	return UNITY_END();
}
