// Replays app/shared/test/vectors.json (generated from engine.ts) against the C++ port.
#include "core/engine.h"
#include "core/json_codec.h"

#include <ArduinoJson.h>
#include <unity.h>

#include <cmath>
#include <cstdio>
#include <fstream>
#include <sstream>
#include <string>

#ifndef VECTORS_PATH
#define VECTORS_PATH "../app/shared/test/vectors.json"
#endif

using namespace aq;

static JsonDocument g_doc;
static const double TOL = 1e-4;

static void expectNear(double expected, double actual, double tol, const char *what, int index) {
	if (std::fabs(expected - actual) > tol) {
		char msg[160];
		std::snprintf(msg, sizeof msg, "%s #%d: expected %.9f got %.9f", what, index, expected, actual);
		TEST_FAIL_MESSAGE(msg);
	}
}

static void expectColor(JsonVariantConst exp, const Color &c, const char *what, int index) {
	expectNear(jsonNumber(exp["r"]), c.r, TOL, what, index);
	expectNear(jsonNumber(exp["g"]), c.g, TOL, what, index);
	expectNear(jsonNumber(exp["b"]), c.b, TOL, what, index);
	expectNear(jsonNumber(exp["w"]), c.w, TOL, what, index);
	expectNear(exp["ww"] | 0.0, c.ww, TOL, what, index);
}

static Color colorOf(JsonVariantConst v) {
	Color c;
	ParseError err;
	TEST_ASSERT_TRUE_MESSAGE(readColor(v, c, err), err.message.c_str());
	return c;
}

static EffectParams effectOf(JsonVariantConst v) {
	EffectParams e;
	ParseError err;
	TEST_ASSERT_TRUE_MESSAGE(readEffect(v, e, err), err.message.c_str());
	return e;
}

/** Wrap keys / windows in a schedule document and parse it with the firmware reader. */
static Schedule scheduleOf(JsonVariantConst keys, JsonVariantConst window) {
	JsonDocument d;
	if (!keys.isNull()) {
		JsonObject tl = d["timelines"].add<JsonObject>();
		tl["strip"] = 0;
		tl["keys"] = keys;
	}
	if (!window.isNull()) d["effects"].add(window);
	Schedule s;
	ParseError err;
	TEST_ASSERT_TRUE_MESSAGE(readSchedule(d.as<JsonVariantConst>(), s, err), err.message.c_str());
	return s;
}

void setUp() {}
void tearDown() {}

static void test_loaded() {
	TEST_ASSERT_FALSE_MESSAGE(g_doc.isNull(), "vectors.json not loaded (VECTORS_PATH)");
	TEST_ASSERT_TRUE(g_doc["engine"].size() > 0);
}

static void test_hash() {
	int i = 0;
	for (JsonVariantConst v : g_doc["hash"].as<JsonArrayConst>()) {
		const uint32_t x = (uint32_t)jsonNumber(v["x"]);
		TEST_ASSERT_EQUAL_UINT32_MESSAGE((uint32_t)jsonNumber(v["out"]), hash32(x), "hash32");
		i++;
	}
	TEST_ASSERT_EQUAL(7, i);
}

static void test_rand() {
	int i = 0;
	for (JsonVariantConst v : g_doc["rand"].as<JsonArrayConst>()) {
		const double r = rand01(v["seed"].as<uint32_t>(), v["a"].as<uint32_t>(), v["b"].as<uint32_t>());
		expectNear(jsonNumber(v["out"]), r, 1e-5, "rand01", i++);
	}
}

static void test_sample() {
	int i = 0;
	for (JsonVariantConst v : g_doc["sample"].as<JsonArrayConst>()) {
		Schedule s = scheduleOf(v["keys"], JsonVariantConst());
		expectColor(v["out"], sampleTimeline(s.timelines[0].keys, jsonNumber(v["tod"])), "sample", i++);
	}
	TEST_ASSERT_EQUAL(57, i);
}

static void test_window() {
	int i = 0;
	for (JsonVariantConst v : g_doc["window"].as<JsonArrayConst>()) {
		Schedule s = scheduleOf(JsonVariantConst(), v["win"]);
		expectNear(jsonNumber(v["out"]), windowWeight(s.effects[0], jsonNumber(v["tod"])), TOL, "window", i++);
	}
}

static void test_effect() {
	int i = 0;
	for (JsonVariantConst v : g_doc["effect"].as<JsonArrayConst>()) {
		const EffectParams e = effectOf(v["e"]);
		const EffectMod m = effectMod(e, jsonNumber(v["t"]), v["strip"].as<int>(), jsonNumber(v["L"]));
		expectNear(jsonNumber(v["out"]["bright"]), m.bright, TOL, "effect.bright", i);
		expectNear(jsonNumber(v["out"]["hue"]), m.hue, TOL, "effect.hue", i);
		expectNear(jsonNumber(v["out"]["white"]), m.white, TOL, "effect.white", i);
		i++;
	}
	TEST_ASSERT_EQUAL(118, i);
}

static void test_apply() {
	int i = 0;
	for (JsonVariantConst v : g_doc["apply"].as<JsonArrayConst>()) {
		EffectMod m;
		m.bright = jsonNumber(v["m"]["bright"]);
		m.hue = jsonNumber(v["m"]["hue"]);
		m.white = jsonNumber(v["m"]["white"]);
		expectColor(v["out"], applyMod(colorOf(v["c"]), m), "apply", i++);
	}
}

static void test_channels() {
	int i = 0;
	for (JsonVariantConst v : g_doc["channels"].as<JsonArrayConst>()) {
		StripType t;
		TEST_ASSERT_TRUE(parseStripType(v["type"].as<const char *>(), t));
		double out[5];
		const int n = toChannels(t, colorOf(v["c"]), out);
		JsonArrayConst exp = v["out"].as<JsonArrayConst>();
		TEST_ASSERT_EQUAL((int)exp.size(), n);
		for (int k = 0; k < n; k++) expectNear(jsonNumber(exp[k]), out[k], TOL, "channels", i);
		i++;
	}
}

static void test_outputs() {
	int i = 0;
	for (JsonVariantConst v : g_doc["outputs"].as<JsonArrayConst>()) {
		DeviceConfig cfg = defaultConfig();
		ParseError err;
		TEST_ASSERT_TRUE_MESSAGE(readConfig(v["cfg"], cfg, err), err.message.c_str());
		std::vector<Color> rendered;
		for (JsonVariantConst c : v["rendered"].as<JsonArrayConst>()) rendered.push_back(colorOf(c));
		const double temp = v["temp"].isNull() ? NAN : jsonNumber(v["temp"]);
		std::vector<double> mv;
		for (JsonVariantConst x : v["moduleV"].as<JsonArrayConst>()) mv.push_back(x.isNull() ? NAN : jsonNumber(x));
		OutputResult o;
		computeOutputs(cfg, rendered.data(), (int)rendered.size(), jsonNumber(v["master"]), temp,
		               v["channelCount"].as<int>(), o, mv.empty() ? nullptr : mv.data(), (int)mv.size());
		JsonArrayConst pwm = v["out"]["pwm"].as<JsonArrayConst>();
		TEST_ASSERT_EQUAL((int)pwm.size(), (int)o.pwm.size());
		for (size_t k = 0; k < pwm.size(); k++) {
			const int diff = (int)o.pwm[k] - pwm[k].as<int>();
			if (diff < -1 || diff > 1) {
				char msg[96];
				std::snprintf(msg, sizeof msg, "outputs #%d pwm[%u]: expected %d got %d", i, (unsigned)k,
				              pwm[k].as<int>(), o.pwm[k]);
				TEST_FAIL_MESSAGE(msg);
			}
		}
		expectNear(jsonNumber(v["out"]["powerW"]), o.powerW, 1e-3, "outputs.powerW", i);
		expectNear(jsonNumber(v["out"]["limitScale"]), o.limitScale, TOL, "outputs.limitScale", i);
		i++;
	}
}

static void test_engine_runs() {
	int run = 0;
	for (JsonVariantConst v : g_doc["engine"].as<JsonArrayConst>()) {
		DeviceConfig cfg = defaultConfig();
		Schedule sched;
		ParseError err;
		TEST_ASSERT_TRUE_MESSAGE(readConfig(v["cfg"], cfg, err), err.message.c_str());
		TEST_ASSERT_TRUE_MESSAGE(readSchedule(v["schedule"], sched, err), err.message.c_str());
		Engine eng(&cfg, &sched);
		double nowMs = 0;
		for (JsonVariantConst step : v["steps"].as<JsonArrayConst>()) {
			if (!step["tick"].isNull()) {
				nowMs = jsonNumber(step["tick"]["nowMs"]);
				eng.tick(jsonNumber(step["tick"]["tod"]), nowMs);
			} else if (!step["frame"].isNull()) {
				const double dt = jsonNumber(step["frame"]["dtMs"]);
				nowMs += dt;
				eng.frame(dt, jsonNumber(step["frame"]["tSec"]));
			} else {
				StatePatch p;
				TEST_ASSERT_TRUE_MESSAGE(readStatePatch(step["patch"], p, err), err.message.c_str());
				eng.patch(p, nowMs);
			}
		}
		int k = 0;
		for (JsonVariantConst c : v["out"]["rendered"].as<JsonArrayConst>()) expectColor(c, eng.rendered[k++], "engine", run);
		TEST_ASSERT_EQUAL_STRING(v["out"]["state"]["mode"].as<const char *>(), toString(eng.state.mode));
		TEST_ASSERT_EQUAL(v["out"]["state"]["power"].as<bool>(), eng.state.power);
		run++;
	}
	TEST_ASSERT_EQUAL(5, run);
}

int main(int, char **) {
	std::ifstream f(VECTORS_PATH);
	std::stringstream ss;
	ss << f.rdbuf();
	const std::string text = ss.str();
	if (!text.empty()) deserializeJson(g_doc, text);
	UNITY_BEGIN();
	RUN_TEST(test_loaded);
	RUN_TEST(test_hash);
	RUN_TEST(test_rand);
	RUN_TEST(test_sample);
	RUN_TEST(test_window);
	RUN_TEST(test_effect);
	RUN_TEST(test_apply);
	RUN_TEST(test_channels);
	RUN_TEST(test_outputs);
	RUN_TEST(test_engine_runs);
	return UNITY_END();
}
