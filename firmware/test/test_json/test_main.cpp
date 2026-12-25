// JSON codec: round trips, validation, clamping, limits.
#include "core/engine.h"
#include "core/json_codec.h"

#include <ArduinoJson.h>
#include <unity.h>

#include <cstdio>
#include <cstring>

#include <cmath>
#include <string>

using namespace aq;

void setUp() {}
void tearDown() {}

static void expectNear(double expected, double actual, double tol, const char *what) {
	if (std::fabs(expected - actual) > tol) {
		char msg[160];
		std::snprintf(msg, sizeof msg, "%s: expected %.6f got %.6f", what, expected, actual);
		TEST_FAIL_MESSAGE(msg);
	}
}

static void expectColor(const Color &e, const Color &a, const char *what) {
	expectNear(e.r, a.r, 1e-3, what);
	expectNear(e.g, a.g, 1e-3, what);
	expectNear(e.b, a.b, 1e-3, what);
	expectNear(e.w, a.w, 1e-3, what);
	expectNear(e.ww, a.ww, 1e-3, what);
}

static void expectContains(const std::string &hay, const char *needle) {
	if (hay.find(needle) == std::string::npos) {
		std::string msg = "message \"" + hay + "\" does not contain \"" + needle + "\"";
		TEST_FAIL_MESSAGE(msg.c_str());
	}
}

static std::string ser(const JsonDocument &doc) {
	std::string s;
	serializeJson(doc, s);
	return s;
}

static bool parse(JsonDocument &doc, const std::string &json) { return !deserializeJson(doc, json); }

static bool cfgRead(const std::string &json, DeviceConfig &cfg, std::string &err) {
	JsonDocument doc;
	TEST_ASSERT_TRUE_MESSAGE(parse(doc, json), "test JSON must parse");
	ParseError e;
	const bool ok = readConfig(doc.as<JsonVariantConst>(), cfg, e);
	err = e.message;
	return ok;
}

static bool schedRead(const std::string &json, Schedule &s, std::string &err) {
	JsonDocument doc;
	TEST_ASSERT_TRUE_MESSAGE(parse(doc, json), "test JSON must parse");
	ParseError e;
	const bool ok = readSchedule(doc.as<JsonVariantConst>(), s, e);
	err = e.message;
	return ok;
}

static bool patchRead(const std::string &json, StatePatch &p, std::string &err) {
	JsonDocument doc;
	TEST_ASSERT_TRUE_MESSAGE(parse(doc, json), "test JSON must parse");
	ParseError e;
	const bool ok = readStatePatch(doc.as<JsonVariantConst>(), p, e);
	err = e.message;
	return ok;
}

static const char *RGB_STRIP = "{\"id\":0,\"type\":\"rgb\",\"channels\":[0,1,2]}";

static std::string oneStrip(const std::string &stripJson) { return "{\"strips\":[" + stripJson + "]}"; }

static std::string oneKeyTimeline(const std::string &keysJson) {
	return "{\"timelines\":[{\"strip\":0,\"keys\":" + keysJson + "}]}";
}

// ---------------------------------------------------------------- round trips
static void test_config_round_trip() {
	DeviceConfig src = defaultConfig("Reef");
	src.pwmHz = 1000;
	src.gamma = 2.0f;
	src.tz = "EST5EDT,M3.2.0,M11.1.0";
	src.powerBudgetW = 120;
	src.strips[1].enabled = false;
	JsonDocument doc;
	writeConfig(doc.to<JsonObject>(), src);
	const std::string text = ser(doc);

	DeviceConfig dst;
	std::string err;
	TEST_ASSERT_TRUE_MESSAGE(cfgRead(text, dst, err), err.c_str());
	TEST_ASSERT_EQUAL_STRING(src.name.c_str(), dst.name.c_str());
	TEST_ASSERT_EQUAL_STRING(src.tz.c_str(), dst.tz.c_str());
	TEST_ASSERT_EQUAL_STRING(src.ntpServer.c_str(), dst.ntpServer.c_str());
	TEST_ASSERT_EQUAL_UINT32(src.tickMs, dst.tickMs);
	TEST_ASSERT_EQUAL_UINT32(src.frameHz, dst.frameHz);
	TEST_ASSERT_EQUAL_UINT32(src.pwmHz, dst.pwmHz);
	TEST_ASSERT_EQUAL_UINT32(src.i2cHz, dst.i2cHz);
	expectNear(src.gamma, dst.gamma, 1e-4, "gamma");
	expectNear(src.supplyV, dst.supplyV, 1e-4, "supplyV");
	expectNear(src.powerBudgetW, dst.powerBudgetW, 1e-4, "powerBudgetW");
	expectNear(src.thermalDerateC, dst.thermalDerateC, 1e-4, "thermalDerateC");
	TEST_ASSERT_EQUAL_UINT32(src.strips.size(), dst.strips.size());
	for (size_t i = 0; i < src.strips.size(); i++) {
		const StripConfig &a = src.strips[i];
		const StripConfig &b = dst.strips[i];
		TEST_ASSERT_EQUAL_INT(a.id, b.id);
		TEST_ASSERT_EQUAL_STRING(a.name.c_str(), b.name.c_str());
		TEST_ASSERT_EQUAL_INT((int)a.type, (int)b.type);
		TEST_ASSERT_EQUAL_INT(a.enabled, b.enabled);
		TEST_ASSERT_TRUE(a.channels == b.channels);
		expectNear(a.lengthIn, b.lengthIn, 1e-3, "lengthIn");
		expectNear(a.ledsPerIn, b.ledsPerIn, 1e-3, "ledsPerIn");
		expectNear(a.maxDuty, b.maxDuty, 1e-3, "maxDuty");
		TEST_ASSERT_EQUAL_UINT32(a.fullCurrentA.size(), b.fullCurrentA.size());
		for (size_t k = 0; k < a.fullCurrentA.size(); k++) expectNear(a.fullCurrentA[k], b.fullCurrentA[k], 1e-3, "fullCurrentA");
	}
}

static void test_schedule_round_trip() {
	const Schedule src = defaultSchedule();
	JsonDocument doc;
	writeSchedule(doc.to<JsonObject>(), src);
	const std::string text = ser(doc);

	Schedule dst;
	std::string err;
	TEST_ASSERT_TRUE_MESSAGE(schedRead(text, dst, err), err.c_str());
	TEST_ASSERT_EQUAL_STRING(src.name.c_str(), dst.name.c_str());
	TEST_ASSERT_EQUAL_UINT32(src.transitionMs, dst.transitionMs);
	TEST_ASSERT_EQUAL_UINT32(src.timelines.size(), dst.timelines.size());
	for (size_t i = 0; i < src.timelines.size(); i++) {
		TEST_ASSERT_EQUAL_INT(src.timelines[i].strip, dst.timelines[i].strip);
		TEST_ASSERT_EQUAL_UINT32(src.timelines[i].keys.size(), dst.timelines[i].keys.size());
		for (size_t k = 0; k < src.timelines[i].keys.size(); k++) {
			const Keyframe &a = src.timelines[i].keys[k];
			const Keyframe &b = dst.timelines[i].keys[k];
			TEST_ASSERT_EQUAL_INT32(a.t, b.t);
			expectColor(a.c, b.c, "key color");
			expectNear(a.i, b.i, 1e-3, "key i");
			TEST_ASSERT_EQUAL_INT((int)a.ease, (int)b.ease);
		}
	}
	TEST_ASSERT_EQUAL_UINT32(src.effects.size(), dst.effects.size());
	TEST_ASSERT_TRUE(!src.effects.empty());
	for (size_t i = 0; i < src.effects.size(); i++) {
		const EffectWindow &a = src.effects[i];
		const EffectWindow &b = dst.effects[i];
		TEST_ASSERT_EQUAL_INT32(a.from, b.from);
		TEST_ASSERT_EQUAL_INT32(a.to, b.to);
		expectNear(a.fadeS, b.fadeS, 1e-3, "fadeS");
		TEST_ASSERT_TRUE(a.strips == b.strips);
		TEST_ASSERT_EQUAL_INT((int)a.effect.type, (int)b.effect.type);
		expectNear(a.effect.level, b.effect.level, 1e-3, "level");
		expectNear(a.effect.speed, b.effect.speed, 1e-3, "speed");
		expectNear(a.effect.outerPeriodS, b.effect.outerPeriodS, 1e-3, "outerPeriodS");
		expectNear(a.effect.innerPeriodS, b.effect.innerPeriodS, 1e-3, "innerPeriodS");
		TEST_ASSERT_EQUAL_UINT32(a.effect.seed, b.effect.seed);
	}
}

static StatePatch persistedPatch(const EngineState &st) {
	JsonDocument doc;
	writePersistedState(doc.to<JsonObject>(), st);
	const std::string text = ser(doc);
	JsonDocument back;
	TEST_ASSERT_TRUE(parse(back, text));
	StatePatch p;
	TEST_ASSERT_TRUE(readPersistedState(back.as<JsonVariantConst>(), p));
	return p;
}

static void test_persisted_state_round_trip() {
	DeviceConfig cfg = defaultConfig();
	Schedule sched = defaultSchedule();
	Engine src(&cfg, &sched);
	src.state.power = false;
	src.state.mode = Mode::Static;
	src.state.master = 0.5;
	src.state.effectsEnabled = false;
	src.state.effectsLevel = 0.25;
	StaticStrip a;
	a.strip = 1;
	a.c = makeColor(0.5, 0.25, 0.75, 0.125, 0);
	a.i = 0.5;
	src.state.statics.push_back(a);
	src.state.staticEffect.type = EffectType::Shimmer;
	src.state.staticEffect.level = 0.5;
	src.state.staticEffect.speed = 2;
	src.state.staticEffect.seed = 42;

	const StatePatch p = persistedPatch(src.state);
	TEST_ASSERT_FALSE(p.hasPreview);
	Engine dst(&cfg, &sched);
	dst.patch(p, 0);
	TEST_ASSERT_FALSE(dst.state.power);
	TEST_ASSERT_EQUAL_INT((int)Mode::Static, (int)dst.state.mode);
	expectNear(0.5, dst.state.master, 1e-4, "master");
	TEST_ASSERT_FALSE(dst.state.effectsEnabled);
	expectNear(0.25, dst.state.effectsLevel, 1e-4, "effectsLevel");
	TEST_ASSERT_EQUAL_UINT32(1, dst.state.statics.size());
	TEST_ASSERT_EQUAL_INT(1, dst.state.statics[0].strip);
	expectColor(a.c, dst.state.statics[0].c, "static color");
	expectNear(0.5, dst.state.statics[0].i, 1e-4, "static i");
	TEST_ASSERT_EQUAL_INT((int)EffectType::Shimmer, (int)dst.state.staticEffect.type);
	expectNear(0.5, dst.state.staticEffect.level, 1e-4, "effect level");
	expectNear(2, dst.state.staticEffect.speed, 1e-4, "effect speed");
	TEST_ASSERT_EQUAL_UINT32(42, dst.state.staticEffect.seed);
}

static void test_persisted_preview_saves_prev_mode() {
	DeviceConfig cfg = defaultConfig();
	Schedule sched = defaultSchedule();
	Engine e(&cfg, &sched);
	e.state.mode = Mode::Static;
	StatePatch pv;
	pv.hasPreview = true;
	pv.preview.tod = 3600;
	pv.preview.speed = 60;
	e.patch(pv, 0);
	TEST_ASSERT_EQUAL_INT((int)Mode::Preview, (int)e.state.mode);

	JsonDocument doc;
	writePersistedState(doc.to<JsonObject>(), e.state);
	TEST_ASSERT_EQUAL_STRING("static", doc["mode"].as<const char *>());

	const StatePatch p = persistedPatch(e.state);
	TEST_ASSERT_TRUE(p.hasMode);
	TEST_ASSERT_EQUAL_INT((int)Mode::Static, (int)p.mode);
	TEST_ASSERT_FALSE(p.hasPreview);
}

static void test_persisted_corrupt_is_lenient() {
	JsonDocument doc;
	TEST_ASSERT_TRUE(parse(doc, "{\"power\":false,\"mode\":\"static\",\"master\":\"loud\"}"));
	StatePatch p;
	TEST_ASSERT_TRUE(readPersistedState(doc.as<JsonVariantConst>(), p));
	TEST_ASSERT_TRUE(p.hasPower);
	TEST_ASSERT_FALSE(p.power);
	TEST_ASSERT_TRUE(p.hasMode);
	TEST_ASSERT_EQUAL_INT((int)Mode::Static, (int)p.mode);
	TEST_ASSERT_FALSE(p.hasMaster);
	JsonDocument arr;
	TEST_ASSERT_TRUE(parse(arr, "[1,2]"));
	TEST_ASSERT_FALSE(readPersistedState(arr.as<JsonVariantConst>(), p));
}

// ---------------------------------------------------------------- validation
static void test_non_object_body() {
	DeviceConfig c = defaultConfig();
	Schedule s;
	StatePatch p;
	std::string err;
	TEST_ASSERT_FALSE(cfgRead("[1,2]", c, err));
	TEST_ASSERT_FALSE(err.empty());
	TEST_ASSERT_FALSE(cfgRead("42", c, err));
	TEST_ASSERT_FALSE(schedRead("\"x\"", s, err));
	TEST_ASSERT_FALSE(schedRead("null", s, err));
	TEST_ASSERT_FALSE(patchRead("true", p, err));
}

static void test_wrong_types() {
	DeviceConfig c = defaultConfig();
	std::string err;
	TEST_ASSERT_FALSE(cfgRead("{\"tickMs\":\"fast\"}", c, err));
	expectContains(err, "tickMs");
	TEST_ASSERT_FALSE(cfgRead("{\"name\":5}", c, err));
	expectContains(err, "name");
	TEST_ASSERT_FALSE(cfgRead(oneStrip("{\"id\":0,\"type\":\"rgb\",\"channels\":[0,1,2],\"enabled\":1}"), c, err));
	expectContains(err, "strips[0].enabled");
	TEST_ASSERT_FALSE(cfgRead(oneStrip("{\"id\":0,\"type\":\"rgb\",\"channels\":\"abc\"}"), c, err));
	expectContains(err, "strips[0].channels");
	TEST_ASSERT_FALSE(cfgRead("{\"strips\":{}}", c, err));
	expectContains(err, "strips");
	StatePatch p;
	TEST_ASSERT_FALSE(patchRead("{\"power\":1}", p, err));
	expectContains(err, "power");
	TEST_ASSERT_FALSE(patchRead("{\"master\":\"x\"}", p, err));
	expectContains(err, "master");
	Schedule s;
	TEST_ASSERT_FALSE(schedRead(oneKeyTimeline("[{\"t\":0,\"c\":{}},{\"t\":\"noon\",\"c\":{}}]"), s, err));
	expectContains(err, "timelines[0].keys[1].t");
}

static void test_bad_enums() {
	DeviceConfig c = defaultConfig();
	Schedule s;
	StatePatch p;
	std::string err;
	TEST_ASSERT_FALSE(cfgRead(oneStrip("{\"id\":0,\"type\":\"rgbx\",\"channels\":[0,1,2]}"), c, err));
	expectContains(err, "strips[0].type");
	TEST_ASSERT_FALSE(patchRead("{\"mode\":\"disco\"}", p, err));
	expectContains(err, "mode");
	TEST_ASSERT_FALSE(schedRead(oneKeyTimeline("[{\"t\":0,\"c\":{},\"ease\":\"bouncy\"}]"), s, err));
	expectContains(err, "timelines[0].keys[0].ease");
	TEST_ASSERT_FALSE(schedRead("{\"effects\":[{\"from\":0,\"to\":10,\"effect\":{\"type\":\"lasers\"}}]}", s, err));
	expectContains(err, "effects[0].effect.type");
	TEST_ASSERT_FALSE(patchRead("{\"staticEffect\":{\"type\":7}}", p, err));
	expectContains(err, "staticEffect.type");
}

static void test_limits() {
	DeviceConfig c = defaultConfig();
	Schedule s;
	std::string err;

	std::string strips = "{\"strips\":[";
	for (int i = 0; i < 17; i++) {
		if (i) strips += ",";
		strips += "{\"id\":" + std::to_string(i % 16) + ",\"type\":\"white\",\"channels\":[" + std::to_string(i) + "]}";
	}
	strips += "]}";
	TEST_ASSERT_FALSE(cfgRead(strips, c, err));
	expectContains(err, "strips");

	auto keys = [](int n) {
		std::string k = "[";
		for (int i = 0; i < n; i++) {
			if (i) k += ",";
			k += "{\"t\":" + std::to_string(i * 100) + ",\"c\":{}}";
		}
		return k + "]";
	};
	TEST_ASSERT_TRUE_MESSAGE(schedRead(oneKeyTimeline(keys(48)), s, err), err.c_str());
	TEST_ASSERT_EQUAL_UINT32(48, s.timelines[0].keys.size());
	TEST_ASSERT_FALSE(schedRead(oneKeyTimeline(keys(49)), s, err));
	expectContains(err, "keys");

	auto windows = [](int n) {
		std::string w = "{\"effects\":[";
		for (int i = 0; i < n; i++) {
			if (i) w += ",";
			w += "{\"from\":0,\"to\":100,\"effect\":{\"type\":\"shimmer\"}}";
		}
		return w + "]}";
	};
	TEST_ASSERT_TRUE_MESSAGE(schedRead(windows(16), s, err), err.c_str());
	TEST_ASSERT_FALSE(schedRead(windows(17), s, err));
	expectContains(err, "effects");
}

static void test_channel_rules() {
	DeviceConfig c = defaultConfig();
	std::string err;
	TEST_ASSERT_FALSE(cfgRead(oneStrip("{\"id\":0,\"type\":\"rgb\",\"channels\":[0,1]}"), c, err));
	expectContains(err, "strips[0].channels");
	TEST_ASSERT_FALSE(cfgRead(oneStrip("{\"id\":0,\"type\":\"white\",\"channels\":[0,1]}"), c, err));
	TEST_ASSERT_FALSE(cfgRead(oneStrip("{\"id\":0,\"type\":\"rgbww\",\"channels\":[0,1,2,3]}"), c, err));
	TEST_ASSERT_TRUE_MESSAGE(cfgRead(oneStrip("{\"id\":0,\"type\":\"rgbww\",\"channels\":[0,1,2,3,63]}"), c, err), err.c_str());
	TEST_ASSERT_FALSE(cfgRead(oneStrip("{\"id\":0,\"type\":\"rgb\",\"channels\":[0,1,64]}"), c, err));
	expectContains(err, "channels");
	TEST_ASSERT_FALSE(cfgRead(oneStrip("{\"id\":0,\"type\":\"rgb\",\"channels\":[0,-1,2]}"), c, err));
	TEST_ASSERT_FALSE(cfgRead(oneStrip("{\"id\":0,\"type\":\"rgb\",\"channels\":[0,1.5,2]}"), c, err));
}

static void test_duplicates() {
	DeviceConfig c = defaultConfig();
	Schedule s;
	std::string err;
	const std::string two = std::string("{\"strips\":[") + RGB_STRIP + "," + RGB_STRIP + "]}";
	TEST_ASSERT_FALSE(cfgRead(two, c, err));
	expectContains(err, "duplicate");
	expectContains(err, "strips[1]");
	TEST_ASSERT_FALSE(schedRead("{\"timelines\":[{\"strip\":2,\"keys\":[]},{\"strip\":2,\"keys\":[]}]}", s, err));
	expectContains(err, "timelines[1]");
	expectContains(err, "duplicate");
}

static void test_clamping() {
	Schedule s;
	std::string err;
	TEST_ASSERT_TRUE_MESSAGE(
	    schedRead(oneKeyTimeline("[{\"t\":90000,\"c\":{\"r\":1.5,\"g\":-0.2,\"b\":0.5},\"i\":3},{\"t\":-5,\"c\":{}}]"), s, err),
	    err.c_str());
	const std::vector<Keyframe> &k = s.timelines[0].keys;
	TEST_ASSERT_EQUAL_UINT32(2, k.size());
	TEST_ASSERT_EQUAL_INT32(0, k[0].t);
	TEST_ASSERT_EQUAL_INT32(86399, k[1].t);
	expectNear(1, k[1].c.r, 1e-6, "r clamp high");
	expectNear(0, k[1].c.g, 1e-6, "g clamp low");
	expectNear(0.5, k[1].c.b, 1e-6, "b untouched");
	expectNear(1, k[1].i, 1e-6, "i clamp");

	TEST_ASSERT_TRUE_MESSAGE(
	    schedRead("{\"effects\":[{\"from\":0,\"to\":1,\"effect\":{\"type\":\"clouds\",\"speed\":50}}]}", s, err), err.c_str());
	expectNear(10, s.effects[0].effect.speed, 1e-9, "speed clamp");
	TEST_ASSERT_TRUE(schedRead("{\"effects\":[{\"from\":0,\"to\":1,\"effect\":{\"speed\":0.01}}]}", s, err));
	expectNear(0.1, s.effects[0].effect.speed, 1e-9, "speed clamp low");

	DeviceConfig c = defaultConfig();
	TEST_ASSERT_TRUE_MESSAGE(cfgRead("{\"pwmHz\":5000,\"tickMs\":10,\"frameHz\":500,\"gamma\":9}", c, err), err.c_str());
	TEST_ASSERT_EQUAL_UINT32(1526, c.pwmHz);
	TEST_ASSERT_EQUAL_UINT32(100, c.tickMs);
	TEST_ASSERT_EQUAL_UINT32(100, c.frameHz);
	expectNear(4, c.gamma, 1e-6, "gamma clamp");
}

static void test_keys_sorted() {
	Schedule s;
	std::string err;
	TEST_ASSERT_TRUE_MESSAGE(
	    schedRead(oneKeyTimeline("[{\"t\":50000,\"c\":{\"r\":1}},{\"t\":100,\"c\":{\"g\":1}},{\"t\":3600,\"c\":{\"b\":1}}]"), s, err),
	    err.c_str());
	const std::vector<Keyframe> &k = s.timelines[0].keys;
	TEST_ASSERT_EQUAL_INT32(100, k[0].t);
	TEST_ASSERT_EQUAL_INT32(3600, k[1].t);
	TEST_ASSERT_EQUAL_INT32(50000, k[2].t);
	expectNear(1, k[0].c.g, 1e-6, "sorted payload follows key");
	expectNear(1, k[2].c.r, 1e-6, "sorted payload follows key");
}

static void test_missing_optionals_keep_defaults() {
	DeviceConfig c = defaultConfig();
	std::string err;
	TEST_ASSERT_TRUE_MESSAGE(cfgRead("{\"name\":\"X\"}", c, err), err.c_str());
	TEST_ASSERT_EQUAL_STRING("X", c.name.c_str());
	TEST_ASSERT_EQUAL_UINT32(4, c.strips.size());
	TEST_ASSERT_EQUAL_UINT32(1500, c.pwmHz);
	TEST_ASSERT_EQUAL_STRING("UTC0", c.tz.c_str());

	// a failed read leaves the output untouched
	TEST_ASSERT_FALSE(cfgRead("{\"name\":\"Y\",\"tickMs\":\"bad\"}", c, err));
	TEST_ASSERT_EQUAL_STRING("X", c.name.c_str());

	Schedule s;
	TEST_ASSERT_TRUE_MESSAGE(schedRead("{}", s, err), err.c_str());
	TEST_ASSERT_TRUE(s.timelines.empty());
	TEST_ASSERT_EQUAL_UINT32(2000, s.transitionMs);

	TEST_ASSERT_TRUE_MESSAGE(cfgRead(oneStrip(RGB_STRIP), c, err), err.c_str());
	TEST_ASSERT_EQUAL_UINT32(1, c.strips.size());
	TEST_ASSERT_EQUAL_STRING("Strip 1", c.strips[0].name.c_str());
	TEST_ASSERT_EQUAL_UINT32(3, c.strips[0].fullCurrentA.size());
	TEST_ASSERT_TRUE(c.strips[0].enabled);
}

static void test_schedule_version() {
	Schedule s;
	std::string err;
	TEST_ASSERT_FALSE(schedRead("{\"version\":2}", s, err));
	expectContains(err, "version");
	TEST_ASSERT_TRUE(schedRead("{\"version\":1}", s, err));
}

// ---------------------------------------------------------------- state patch / time / wifi
static void test_preview_null_absent_object() {
	StatePatch p;
	std::string err;
	TEST_ASSERT_TRUE(patchRead("{\"master\":0.5}", p, err));
	TEST_ASSERT_FALSE(p.hasPreview);
	TEST_ASSERT_TRUE(p.hasMaster);

	TEST_ASSERT_TRUE(patchRead("{\"preview\":null}", p, err));
	TEST_ASSERT_TRUE(p.hasPreview);
	TEST_ASSERT_TRUE(p.previewNull);

	TEST_ASSERT_TRUE_MESSAGE(patchRead("{\"preview\":{\"tod\":7200,\"speed\":60,\"timeoutS\":30}}", p, err), err.c_str());
	TEST_ASSERT_TRUE(p.hasPreview);
	TEST_ASSERT_FALSE(p.previewNull);
	expectNear(7200, p.preview.tod, 1e-9, "tod");
	expectNear(60, p.preview.speed, 1e-9, "speed");
	expectNear(30, p.preview.timeoutS, 1e-9, "timeoutS");

	TEST_ASSERT_FALSE(patchRead("{\"preview\":5}", p, err));
	expectContains(err, "preview");
}

static void test_state_patch_fields() {
	StatePatch p;
	std::string err;
	TEST_ASSERT_TRUE_MESSAGE(
	    patchRead("{\"power\":true,\"mode\":\"static\",\"master\":2,\"effectsEnabled\":false,\"effectsLevel\":0.5,"
	              "\"static\":[{\"strip\":3,\"c\":{\"r\":1},\"i\":0.5}]}",
	              p, err),
	    err.c_str());
	TEST_ASSERT_TRUE(p.hasPower && p.power);
	TEST_ASSERT_TRUE(p.hasMode);
	TEST_ASSERT_EQUAL_INT((int)Mode::Static, (int)p.mode);
	expectNear(1, p.master, 1e-9, "master clamp");
	TEST_ASSERT_TRUE(p.hasEffectsEnabled && !p.effectsEnabled);
	TEST_ASSERT_TRUE(p.hasEffectsLevel);
	TEST_ASSERT_TRUE(p.hasStatic);
	TEST_ASSERT_EQUAL_UINT32(1, p.statics.size());
	TEST_ASSERT_EQUAL_INT(3, p.statics[0].strip);
	TEST_ASSERT_FALSE(patchRead("{\"static\":[{\"c\":{}}]}", p, err));
	expectContains(err, "static[0].strip");
	TEST_ASSERT_FALSE(patchRead("{\"static\":[{\"strip\":0}]}", p, err));
	expectContains(err, "static[0].c");
}

static void test_time_set() {
	int64_t epoch = 0;
	bool hasTz = true;
	std::string tz, err;
	JsonDocument doc;
	ParseError e;

	TEST_ASSERT_TRUE(parse(doc, "{\"epoch\":1750000000,\"tz\":\"EST5EDT\"}"));
	TEST_ASSERT_TRUE(readTimeSet(doc.as<JsonVariantConst>(), epoch, hasTz, tz, e));
	TEST_ASSERT_EQUAL_INT64(1750000000, epoch);
	TEST_ASSERT_TRUE(hasTz);
	TEST_ASSERT_EQUAL_STRING("EST5EDT", tz.c_str());

	TEST_ASSERT_TRUE(parse(doc, "{\"epoch\":1750000000}"));
	TEST_ASSERT_TRUE(readTimeSet(doc.as<JsonVariantConst>(), epoch, hasTz, tz, e));
	TEST_ASSERT_FALSE(hasTz);

	TEST_ASSERT_TRUE(parse(doc, "{\"tz\":\"UTC0\"}"));
	e = ParseError();
	TEST_ASSERT_FALSE(readTimeSet(doc.as<JsonVariantConst>(), epoch, hasTz, tz, e));
	expectContains(e.message, "epoch");

	TEST_ASSERT_TRUE(parse(doc, "{\"epoch\":5}"));
	TEST_ASSERT_TRUE(readTimeSet(doc.as<JsonVariantConst>(), epoch, hasTz, tz, e));
	TEST_ASSERT_EQUAL_INT64(946684800, epoch);
	TEST_ASSERT_TRUE(parse(doc, "{\"epoch\":9999999999}"));
	TEST_ASSERT_TRUE(readTimeSet(doc.as<JsonVariantConst>(), epoch, hasTz, tz, e));
	TEST_ASSERT_EQUAL_INT64(4102444799LL, epoch);

	TEST_ASSERT_TRUE(parse(doc, "{\"epoch\":1750000000,\"tz\":\"\"}"));
	e = ParseError();
	TEST_ASSERT_FALSE(readTimeSet(doc.as<JsonVariantConst>(), epoch, hasTz, tz, e));
	expectContains(e.message, "tz");
}

static bool wifiRead(const std::string &json, std::string &ssid, std::string &pass, std::string &err) {
	JsonDocument doc;
	TEST_ASSERT_TRUE(parse(doc, json));
	ParseError e;
	const bool ok = readWifiSet(doc.as<JsonVariantConst>(), ssid, pass, e);
	err = e.message;
	return ok;
}

static void test_wifi_set() {
	std::string ssid, pass, err;
	TEST_ASSERT_TRUE_MESSAGE(wifiRead("{\"ssid\":\"home\",\"pass\":\"hunter22!\"}", ssid, pass, err), err.c_str());
	TEST_ASSERT_EQUAL_STRING("home", ssid.c_str());
	TEST_ASSERT_EQUAL_STRING("hunter22!", pass.c_str());
	TEST_ASSERT_TRUE(wifiRead("{\"ssid\":\"open\",\"pass\":\"\"}", ssid, pass, err));
	TEST_ASSERT_TRUE(pass.empty());
	TEST_ASSERT_TRUE(wifiRead("{\"ssid\":\"open\"}", ssid, pass, err));
	TEST_ASSERT_TRUE(pass.empty());
	TEST_ASSERT_TRUE(wifiRead("{\"ssid\":\"" + std::string(32, 'a') + "\"}", ssid, pass, err));

	TEST_ASSERT_FALSE(wifiRead("{\"ssid\":\"\"}", ssid, pass, err));
	expectContains(err, "ssid");
	TEST_ASSERT_FALSE(wifiRead("{\"pass\":\"abcdefgh\"}", ssid, pass, err));
	TEST_ASSERT_FALSE(wifiRead("{\"ssid\":\"" + std::string(33, 'a') + "\"}", ssid, pass, err));
	expectContains(err, "ssid");
	TEST_ASSERT_FALSE(wifiRead("{\"ssid\":\"x\",\"pass\":\"1234567\"}", ssid, pass, err));
	expectContains(err, "pass");
	TEST_ASSERT_FALSE(wifiRead("{\"ssid\":\"x\",\"pass\":12345678}", ssid, pass, err));
}

static void test_json_number_precision() {
	JsonDocument doc;
	TEST_ASSERT_TRUE(parse(doc, "{\"a\":86000.3,\"b\":1.3,\"c\":0.1,\"d\":42,\"e\":-7.25}"));
	TEST_ASSERT_TRUE(jsonNumber(doc["a"]) == 86000.3);
	TEST_ASSERT_TRUE(jsonNumber(doc["b"]) == 1.3);
	TEST_ASSERT_TRUE(jsonNumber(doc["c"]) == 0.1);
	TEST_ASSERT_TRUE(jsonNumber(doc["d"]) == 42.0);
	TEST_ASSERT_TRUE(jsonNumber(doc["e"]) == -7.25);
}

static void test_enum_strings() {
	Mode m;
	TEST_ASSERT_TRUE(parseMode("preview", m));
	TEST_ASSERT_EQUAL_INT((int)Mode::Preview, (int)m);
	TEST_ASSERT_FALSE(parseMode("PREVIEW", m));
	TEST_ASSERT_FALSE(parseMode(nullptr, m));
	EffectType t;
	TEST_ASSERT_TRUE(parseEffectType("hueDrift", t));
	TEST_ASSERT_EQUAL_STRING("hueDrift", toString(t));
	for (int i = 0; i <= (int)EffectType::Twinkle; i++) {
		EffectType back;
		TEST_ASSERT_TRUE(parseEffectType(toString((EffectType)i), back));
		TEST_ASSERT_EQUAL_INT(i, (int)back);
	}
	TEST_ASSERT_EQUAL_STRING("api", toString(TimeSource::Api));
}

static int positionOf(const DeviceConfig &c, int id) {
	for (const StripConfig &s : c.strips)
		if (s.id == id) return s.position;
	return -99;
}

static void test_strip_positions() {
	// defaults: position = id, echoed in the config JSON
	DeviceConfig def = defaultConfig();
	for (const StripConfig &s : def.strips) TEST_ASSERT_EQUAL_INT(s.id, s.position);
	JsonDocument out;
	writeConfig(out.to<JsonObject>(), def);
	TEST_ASSERT_EQUAL_INT(2, out["strips"][2]["position"].as<int>());

	auto parse = [](const char *json, DeviceConfig &c) {
		JsonDocument d;
		deserializeJson(d, json);
		ParseError err;
		c = defaultConfig();
		return readConfig(d.as<JsonVariantConst>(), c, err);
	};
	const char *strip = "{\"id\":%d,\"type\":\"white\",\"channels\":[%d]%s}";
	auto make = [&](std::initializer_list<std::pair<int, int>> items) { // (id, position or -1)
		std::string s = "{\"strips\":[";
		bool first = true;
		for (auto it : items) {
			char pos[32] = "";
			if (it.second >= 0) std::snprintf(pos, sizeof pos, ",\"position\":%d", it.second);
			char buf[128];
			std::snprintf(buf, sizeof buf, strip, it.first, it.first, pos);
			s += (first ? "" : ",") + std::string(buf);
			first = false;
		}
		return s + "]}";
	};
	DeviceConfig c;
	// missing -> id order
	TEST_ASSERT_TRUE(parse(make({{5, -1}, {2, -1}, {9, -1}}).c_str(), c));
	TEST_ASSERT_EQUAL_INT(1, positionOf(c, 5));
	TEST_ASSERT_EQUAL_INT(0, positionOf(c, 2));
	TEST_ASSERT_EQUAL_INT(2, positionOf(c, 9));
	// given order kept, gaps closed: 10, 3, 7 -> 2, 0, 1
	TEST_ASSERT_TRUE(parse(make({{0, 10}, {1, 3}, {2, 7}}).c_str(), c));
	TEST_ASSERT_EQUAL_INT(2, positionOf(c, 0));
	TEST_ASSERT_EQUAL_INT(0, positionOf(c, 1));
	TEST_ASSERT_EQUAL_INT(1, positionOf(c, 2));
	// duplicates -> unique, ties broken by id
	TEST_ASSERT_TRUE(parse(make({{3, 0}, {1, 0}, {2, 1}}).c_str(), c));
	TEST_ASSERT_EQUAL_INT(1, positionOf(c, 3));
	TEST_ASSERT_EQUAL_INT(0, positionOf(c, 1));
	TEST_ASSERT_EQUAL_INT(2, positionOf(c, 2));
	// wrong type -> error naming the field
	JsonDocument d;
	deserializeJson(d, "{\"strips\":[{\"id\":0,\"type\":\"white\",\"channels\":[3],\"position\":\"front\"}]}");
	ParseError err;
	DeviceConfig bad = defaultConfig();
	TEST_ASSERT_FALSE(readConfig(d.as<JsonVariantConst>(), bad, err));
	TEST_ASSERT_NOT_NULL(std::strstr(err.message.c_str(), "strips[0].position"));
}


// ---------------------------------------------------------------- radio
static void test_radio_config() {
	DeviceConfig def = defaultConfig();
	TEST_ASSERT_TRUE(def.radio.mode == RadioMode::Ble);
	TEST_ASSERT_TRUE(def.radio.network == NetworkMode::Home);
	TEST_ASSERT_TRUE(def.radio.hotspot == HotspotMode::Auto);
	TEST_ASSERT_EQUAL_INT(10, def.radio.awakeMin);
	TEST_ASSERT_EQUAL_INT(24, def.radio.syncH);
	TEST_ASSERT_EQUAL_STRING("AquaLight-Net", def.radio.sharedSsid.c_str());
	TEST_ASSERT_EQUAL_STRING("", def.radio.sharedPass.c_str());
	TEST_ASSERT_TRUE(def.radio.lowTx);
	TEST_ASSERT_EQUAL_INT(2, def.radio.bleIntervalS);

	// round trip
	DeviceConfig src = defaultConfig();
	src.radio.mode = RadioMode::Off;
	src.radio.network = NetworkMode::Shared;
	src.radio.hotspot = HotspotMode::OnDemand;
	src.radio.awakeMin = 30;
	src.radio.syncH = 0;
	src.radio.sharedSsid = "TankNet";
	src.radio.sharedPass = "fishfish";
	src.radio.lowTx = false;
	src.radio.bleIntervalS = 7;
	JsonDocument doc;
	writeConfig(doc.to<JsonObject>(), src);
	TEST_ASSERT_EQUAL_STRING("onDemand", doc["radio"]["hotspot"].as<const char *>());
	DeviceConfig dst = defaultConfig();
	std::string err;
	TEST_ASSERT_TRUE_MESSAGE(cfgRead(ser(doc), dst, err), err.c_str());
	TEST_ASSERT_TRUE(dst.radio.mode == RadioMode::Off);
	TEST_ASSERT_TRUE(dst.radio.network == NetworkMode::Shared);
	TEST_ASSERT_TRUE(dst.radio.hotspot == HotspotMode::OnDemand);
	TEST_ASSERT_EQUAL_INT(30, dst.radio.awakeMin);
	TEST_ASSERT_EQUAL_INT(0, dst.radio.syncH);
	TEST_ASSERT_EQUAL_STRING("TankNet", dst.radio.sharedSsid.c_str());
	TEST_ASSERT_EQUAL_STRING("fishfish", dst.radio.sharedPass.c_str());
	TEST_ASSERT_FALSE(dst.radio.lowTx);
	TEST_ASSERT_EQUAL_INT(7, dst.radio.bleIntervalS);

	// absent radio keeps the current values; partial object keeps the other fields
	DeviceConfig keep = dst;
	TEST_ASSERT_TRUE(cfgRead("{\"name\":\"x\"}", keep, err));
	TEST_ASSERT_EQUAL_INT(30, keep.radio.awakeMin);
	TEST_ASSERT_TRUE(cfgRead("{\"radio\":{\"mode\":\"wifi\"}}", keep, err));
	TEST_ASSERT_TRUE(keep.radio.mode == RadioMode::Wifi);
	TEST_ASSERT_EQUAL_STRING("TankNet", keep.radio.sharedSsid.c_str());

	// clamping
	DeviceConfig c = defaultConfig();
	TEST_ASSERT_TRUE(cfgRead("{\"radio\":{\"awakeMin\":0,\"syncH\":1000,\"bleIntervalS\":0}}", c, err));
	TEST_ASSERT_EQUAL_INT(1, c.radio.awakeMin);
	TEST_ASSERT_EQUAL_INT(168, c.radio.syncH);
	TEST_ASSERT_EQUAL_INT(1, c.radio.bleIntervalS);
	TEST_ASSERT_TRUE(cfgRead("{\"radio\":{\"awakeMin\":500,\"syncH\":-3,\"bleIntervalS\":60}}", c, err));
	TEST_ASSERT_EQUAL_INT(120, c.radio.awakeMin);
	TEST_ASSERT_EQUAL_INT(0, c.radio.syncH);
	TEST_ASSERT_EQUAL_INT(10, c.radio.bleIntervalS);
	TEST_ASSERT_TRUE(cfgRead("{\"radio\":{\"bleIntervalS\":4.6}}", c, err));
	TEST_ASSERT_EQUAL_INT(5, c.radio.bleIntervalS);
	// sharedSsid counts UTF-8 bytes: 16 x "é" (2 bytes) = 32 ok, 17 = 34 too long
	std::string e16, e17;
	for (int i = 0; i < 16; i++) e16 += "\xC3\xA9";
	e17 = e16 + "\xC3\xA9";
	TEST_ASSERT_TRUE_MESSAGE(cfgRead("{\"radio\":{\"sharedSsid\":\"" + e16 + "\"}}", c, err), err.c_str());
	TEST_ASSERT_EQUAL_size_t(32, c.radio.sharedSsid.size());
	TEST_ASSERT_FALSE(cfgRead("{\"radio\":{\"sharedSsid\":\"" + e17 + "\"}}", c, err));
	TEST_ASSERT_EQUAL_STRING("radio.sharedSsid: expected 1..32 bytes", err.c_str());
	// sharedPass: printable ASCII only (space and ~ are fine)
	TEST_ASSERT_TRUE_MESSAGE(cfgRead("{\"radio\":{\"sharedPass\":\" fish~fish \"}}", c, err), err.c_str());

	// errors with field paths; a failed read leaves the config unchanged
	struct Bad {
		const char *json, *path;
	} bad[] = {
	    {"{\"radio\":5}", "radio"},
	    {"{\"radio\":{\"mode\":\"zigbee\"}}", "radio.mode"},
	    {"{\"radio\":{\"network\":1}}", "radio.network"},
	    {"{\"radio\":{\"hotspot\":\"always\"}}", "radio.hotspot"},
	    {"{\"radio\":{\"awakeMin\":\"10\"}}", "radio.awakeMin"},
	    {"{\"radio\":{\"syncH\":true}}", "radio.syncH"},
	    {"{\"radio\":{\"lowTx\":1}}", "radio.lowTx"},
	    {"{\"radio\":{\"bleIntervalS\":\"2\"}}", "radio.bleIntervalS"},
	    {"{\"radio\":{\"sharedPass\":\"fish\\tfish\"}}", "radio.sharedPass"},
	    {"{\"radio\":{\"sharedPass\":\"fischf\xC3\xBC\xC3\x9F\"}}", "radio.sharedPass"},
	    {"{\"radio\":{\"sharedSsid\":\"\"}}", "radio.sharedSsid"},
	    {"{\"radio\":{\"sharedSsid\":\"123456789012345678901234567890123\"}}", "radio.sharedSsid"},
	    {"{\"radio\":{\"sharedPass\":\"short\"}}", "radio.sharedPass"},
	    {"{\"radio\":{\"sharedPass\":\"1234567890123456789012345678901234567890123456789012345678901234\"}}",
	     "radio.sharedPass"},
	    {"{\"radio\":{\"network\":\"shared\"}}", "radio.sharedPass"},
	    {"{\"radio\":{\"network\":\"shared\",\"sharedPass\":\"\"}}", "radio.sharedPass"},
	};
	for (const Bad &b : bad) {
		DeviceConfig x = defaultConfig();
		TEST_ASSERT_FALSE_MESSAGE(cfgRead(b.json, x, err), b.json);
		TEST_ASSERT_TRUE_MESSAGE(err.rfind(std::string(b.path) + ":", 0) == 0, (std::string(b.json) + " -> " + err).c_str());
		TEST_ASSERT_TRUE(x.radio.mode == RadioMode::Ble);
	}
	DeviceConfig ok = defaultConfig();
	TEST_ASSERT_TRUE_MESSAGE(cfgRead("{\"radio\":{\"network\":\"shared\",\"sharedPass\":\"12345678\"}}", ok, err), err.c_str());
	TEST_ASSERT_TRUE(cfgRead("{\"radio\":{\"sharedPass\":\"\"}}", ok, err) == false); // shared still needs it
}

static void test_radio_request_and_status() {
	auto req = [](const char *json, RadioRequest &q, std::string &err) {
		JsonDocument d;
		deserializeJson(d, json);
		ParseError e;
		const bool ok = readRadioRequest(d.as<JsonVariantConst>(), q, e);
		err = e.message;
		return ok;
	};
	RadioRequest q;
	std::string err;
	TEST_ASSERT_TRUE(req("{\"op\":\"wake\"}", q, err));
	TEST_ASSERT_TRUE(q.op == RadioOp::Wake);
	TEST_ASSERT_EQUAL_INT(0, q.min);
	TEST_ASSERT_TRUE(req("{\"op\":\"hotspot\",\"min\":15}", q, err));
	TEST_ASSERT_TRUE(q.op == RadioOp::Hotspot);
	TEST_ASSERT_EQUAL_INT(15, q.min);
	TEST_ASSERT_TRUE(req("{\"op\":\"sleep\",\"min\":0}", q, err));
	TEST_ASSERT_TRUE(q.op == RadioOp::Sleep);
	TEST_ASSERT_EQUAL_INT(1, q.min);
	TEST_ASSERT_TRUE(req("{\"op\":\"wake\",\"min\":999}", q, err));
	TEST_ASSERT_EQUAL_INT(120, q.min);
	TEST_ASSERT_FALSE(req("{\"op\":\"nap\"}", q, err));
	TEST_ASSERT_EQUAL_STRING("op: expected wake | hotspot | sleep", err.c_str());
	TEST_ASSERT_FALSE(req("{}", q, err));
	TEST_ASSERT_FALSE(req("{\"op\":\"wake\",\"min\":\"5\"}", q, err));
	TEST_ASSERT_EQUAL_STRING("min: expected a number", err.c_str());
	TEST_ASSERT_FALSE(req("[1]", q, err));

	RadioStatus st;
	st.mode = RadioMode::Wifi;
	st.network = NetworkMode::Shared;
	st.wifi = WifiState::Host;
	st.ble = true;
	st.bleClients = 1;
	st.sleepInS = 42;
	st.wake = WakeReason::Peers;
	st.apClients = 2;
	JsonDocument doc;
	writeRadioStatus(doc.to<JsonObject>(), st);
	TEST_ASSERT_EQUAL_STRING(
	    "{\"mode\":\"wifi\",\"network\":\"shared\",\"wifi\":\"host\",\"ble\":true,\"bleClients\":1,\"sleepInS\":42,"
	    "\"wake\":\"peers\",\"apClients\":2}",
	    ser(doc).c_str());
	TEST_ASSERT_EQUAL_STRING("connecting", toString(WifiState::Connecting));
	TEST_ASSERT_EQUAL_STRING("always", toString(WakeReason::Always));
	TEST_ASSERT_EQUAL_STRING("sync", toString(WakeReason::Sync));
}

// ---------------------------------------------------------------- panel LEDs
static void test_panel_led_config() {
	DeviceConfig def = defaultConfig();
	TEST_ASSERT_TRUE(def.panelLeds.mode == PanelLedMode::On);
	JsonDocument d0;
	writeConfig(d0.to<JsonObject>(), def);
	TEST_ASSERT_EQUAL_STRING("on", d0["panelLeds"]["mode"].as<const char *>());
	TEST_ASSERT_EQUAL_INT(10, d0["panelLeds"]["idleS"].as<int>());
	TEST_ASSERT_EQUAL_INT(50, d0["panelLeds"]["nightPct"].as<int>());
	TEST_ASSERT_EQUAL_INT(18, d0["panelLeds"]["nightFrom"].as<int>());
	TEST_ASSERT_EQUAL_INT(6, d0["panelLeds"]["nightTo"].as<int>());

	// round trip
	DeviceConfig src = defaultConfig();
	src.panelLeds.mode = PanelLedMode::Night;
	src.panelLeds.idleS = 30;
	src.panelLeds.nightPct = 20;
	src.panelLeds.nightFrom = 21;
	src.panelLeds.nightTo = 7;
	JsonDocument doc;
	writeConfig(doc.to<JsonObject>(), src);
	DeviceConfig dst = defaultConfig();
	std::string err;
	TEST_ASSERT_TRUE_MESSAGE(cfgRead(ser(doc), dst, err), err.c_str());
	TEST_ASSERT_TRUE(dst.panelLeds.mode == PanelLedMode::Night);
	TEST_ASSERT_EQUAL_INT(30, dst.panelLeds.idleS);
	TEST_ASSERT_EQUAL_INT(20, dst.panelLeds.nightPct);
	TEST_ASSERT_EQUAL_INT(21, dst.panelLeds.nightFrom);
	TEST_ASSERT_EQUAL_INT(7, dst.panelLeds.nightTo);
	for (const char *m : {"on", "idle", "night", "off"}) {
		DeviceConfig x = defaultConfig();
		TEST_ASSERT_TRUE(cfgRead(std::string("{\"panelLeds\":{\"mode\":\"") + m + "\"}}", x, err));
		TEST_ASSERT_EQUAL_STRING(m, toString(x.panelLeds.mode));
	}

	// absent keeps the current values; partial object keeps the other fields
	DeviceConfig keep = dst;
	TEST_ASSERT_TRUE(cfgRead("{\"name\":\"x\"}", keep, err));
	TEST_ASSERT_EQUAL_INT(20, keep.panelLeds.nightPct);
	TEST_ASSERT_TRUE(cfgRead("{\"panelLeds\":{\"mode\":\"idle\"}}", keep, err));
	TEST_ASSERT_TRUE(keep.panelLeds.mode == PanelLedMode::Idle);
	TEST_ASSERT_EQUAL_INT(30, keep.panelLeds.idleS);
	TEST_ASSERT_EQUAL_INT(21, keep.panelLeds.nightFrom);

	// clamping
	DeviceConfig c = defaultConfig();
	TEST_ASSERT_TRUE(cfgRead("{\"panelLeds\":{\"idleS\":0,\"nightPct\":0,\"nightFrom\":-5,\"nightTo\":-1}}", c, err));
	TEST_ASSERT_EQUAL_INT(2, c.panelLeds.idleS);
	TEST_ASSERT_EQUAL_INT(1, c.panelLeds.nightPct);
	TEST_ASSERT_EQUAL_INT(0, c.panelLeds.nightFrom);
	TEST_ASSERT_EQUAL_INT(0, c.panelLeds.nightTo);
	TEST_ASSERT_TRUE(cfgRead("{\"panelLeds\":{\"idleS\":600,\"nightPct\":250,\"nightFrom\":24,\"nightTo\":99}}", c, err));
	TEST_ASSERT_EQUAL_INT(60, c.panelLeds.idleS);
	TEST_ASSERT_EQUAL_INT(100, c.panelLeds.nightPct);
	TEST_ASSERT_EQUAL_INT(23, c.panelLeds.nightFrom);
	TEST_ASSERT_EQUAL_INT(23, c.panelLeds.nightTo);
	TEST_ASSERT_TRUE(cfgRead("{\"panelLeds\":{\"idleS\":4.6}}", c, err));
	TEST_ASSERT_EQUAL_INT(5, c.panelLeds.idleS);

	// errors with field paths; a failed read leaves the config unchanged
	struct Bad {
		const char *json, *path;
	} bad[] = {
	    {"{\"panelLeds\":5}", "panelLeds"},
	    {"{\"panelLeds\":{\"mode\":\"dim\"}}", "panelLeds.mode"},
	    {"{\"panelLeds\":{\"mode\":1}}", "panelLeds.mode"},
	    {"{\"panelLeds\":{\"idleS\":\"10\"}}", "panelLeds.idleS"},
	    {"{\"panelLeds\":{\"nightPct\":true}}", "panelLeds.nightPct"},
	    {"{\"panelLeds\":{\"nightFrom\":\"18\"}}", "panelLeds.nightFrom"},
	    {"{\"panelLeds\":{\"nightTo\":[6]}}", "panelLeds.nightTo"},
	};
	for (const Bad &b : bad) {
		DeviceConfig x = defaultConfig();
		TEST_ASSERT_FALSE_MESSAGE(cfgRead(b.json, x, err), b.json);
		TEST_ASSERT_TRUE_MESSAGE(err.rfind(std::string(b.path) + ":", 0) == 0, (std::string(b.json) + " -> " + err).c_str());
		TEST_ASSERT_TRUE(x.panelLeds.mode == PanelLedMode::On);
	}
}

// ---------------------------------------------------------------- drive config + module telemetry (rev F)
static void test_drive_config() {
	DeviceConfig def = defaultConfig();
	JsonDocument d0;
	writeConfig(d0.to<JsonObject>(), def);
	TEST_ASSERT_EQUAL_STRING("auto", d0["drive"]["mode"].as<const char *>());
	TEST_ASSERT_EQUAL_FLOAT(12.0f, d0["drive"]["setV"].as<float>());
	TEST_ASSERT_EQUAL_FLOAT(13.0f, d0["drive"]["maxV"].as<float>());
	TEST_ASSERT_TRUE(d0["drive"]["colorComp"].as<bool>());
	TEST_ASSERT_EQUAL_FLOAT(8.0f, d0["drive"]["iLimitA"].as<float>());

	DeviceConfig src = defaultConfig();
	src.drive.mode = DriveMode::Manual;
	src.drive.setV = 12.7f;
	src.drive.maxV = 13.5f;
	src.drive.colorComp = false;
	src.drive.iLimitA = 4.5f;
	JsonDocument doc;
	writeConfig(doc.to<JsonObject>(), src);
	DeviceConfig dst = defaultConfig();
	std::string err;
	TEST_ASSERT_TRUE_MESSAGE(cfgRead(ser(doc), dst, err), err.c_str());
	TEST_ASSERT_TRUE(dst.drive.mode == DriveMode::Manual);
	TEST_ASSERT_EQUAL_FLOAT(12.7f, dst.drive.setV);
	TEST_ASSERT_EQUAL_FLOAT(13.5f, dst.drive.maxV);
	TEST_ASSERT_FALSE(dst.drive.colorComp);
	TEST_ASSERT_EQUAL_FLOAT(4.5f, dst.drive.iLimitA);

	// absent keeps; partial keeps the other fields
	DeviceConfig keep = dst;
	TEST_ASSERT_TRUE(cfgRead("{\"name\":\"x\"}", keep, err));
	TEST_ASSERT_EQUAL_FLOAT(12.7f, keep.drive.setV);
	TEST_ASSERT_TRUE(cfgRead("{\"drive\":{\"mode\":\"auto\"}}", keep, err));
	TEST_ASSERT_TRUE(keep.drive.mode == DriveMode::Auto);
	TEST_ASSERT_EQUAL_FLOAT(12.7f, keep.drive.setV);

	// clamping: maxV 12..13.5, setV 12..maxV, 0.1 V steps, iLimitA 1..8
	DeviceConfig c = defaultConfig();
	TEST_ASSERT_TRUE(cfgRead("{\"drive\":{\"maxV\":20,\"setV\":99,\"iLimitA\":0}}", c, err));
	TEST_ASSERT_EQUAL_FLOAT(13.5f, c.drive.maxV);
	TEST_ASSERT_EQUAL_FLOAT(13.5f, c.drive.setV);
	TEST_ASSERT_EQUAL_FLOAT(1.0f, c.drive.iLimitA);
	TEST_ASSERT_TRUE(cfgRead("{\"drive\":{\"maxV\":12.84,\"setV\":13.2}}", c, err));
	TEST_ASSERT_EQUAL_FLOAT(12.8f, c.drive.maxV);
	TEST_ASSERT_EQUAL_FLOAT(12.8f, c.drive.setV);
	TEST_ASSERT_TRUE(cfgRead("{\"drive\":{\"setV\":3}}", c, err));
	TEST_ASSERT_EQUAL_FLOAT(12.0f, c.drive.setV);

	// errors
	TEST_ASSERT_FALSE(cfgRead("{\"drive\":{\"mode\":\"turbo\"}}", c, err));
	TEST_ASSERT_TRUE(err.find("drive.mode") != std::string::npos);
	TEST_ASSERT_FALSE(cfgRead("{\"drive\":{\"colorComp\":1}}", c, err));
	TEST_ASSERT_FALSE(cfgRead("{\"drive\":5}", c, err));
}

static void test_module_kind_and_power() {
	ModuleInfo m;
	m.index = 1;
	{
		JsonDocument d;
		writeModule(d.to<JsonObject>(), m); // absent: no kind
		TEST_ASSERT_TRUE(d["kind"].isNull());
	}
	m.present = true;
	{
		JsonDocument d;
		writeModule(d.to<JsonObject>(), m);
		TEST_ASSERT_EQUAL_STRING("fixed", d["kind"].as<const char *>());
		TEST_ASSERT_TRUE(d["power"].isNull());
	}
	m.regulated = true;
	{
		JsonDocument d;
		writeModule(d.to<JsonObject>(), m); // no readings yet
		TEST_ASSERT_EQUAL_STRING("regulated", d["kind"].as<const char *>());
		TEST_ASSERT_TRUE(d["power"]["vin"].isNull());
		TEST_ASSERT_TRUE(d["power"]["eff"].isNull());
		TEST_ASSERT_EQUAL_STRING("off", d["power"]["status"].as<const char *>());
		TEST_ASSERT_TRUE(d["power"]["fault"].isNull());
	}
	m.power.hasIn = m.power.hasOut = true;
	m.power.vin = 15.04f;
	m.power.iin = 2.1234f;
	m.power.pin = 31.9f;
	m.power.vout = 12.61f;
	m.power.iout = 2.4f;
	m.power.pout = 30.3f;
	m.power.setV = 12.6f;
	m.power.actV = 12.6f;
	m.power.status = DriveStatus::Ok;
	{
		JsonDocument d;
		writeModule(d.to<JsonObject>(), m);
		JsonObjectConst p = d["power"];
		TEST_ASSERT_EQUAL_FLOAT(15.04f, p["vin"].as<float>());
		TEST_ASSERT_EQUAL_FLOAT(2.123f, p["iin"].as<float>());
		TEST_ASSERT_EQUAL_FLOAT(12.61f, p["vout"].as<float>());
		TEST_ASSERT_EQUAL_FLOAT(0.95f, p["eff"].as<float>());
		TEST_ASSERT_EQUAL_FLOAT(12.6f, p["setV"].as<float>());
		TEST_ASSERT_EQUAL_STRING("ok", p["status"].as<const char *>());
	}
	m.power.status = DriveStatus::Fault;
	m.power.fault = DriveFault::Uv;
	{
		JsonDocument d;
		writeModule(d.to<JsonObject>(), m);
		TEST_ASSERT_EQUAL_STRING("fault", d["power"]["status"].as<const char *>());
		TEST_ASSERT_EQUAL_STRING("uv", d["power"]["fault"].as<const char *>());
	}
	for (DriveFault f : {DriveFault::Scp, DriveFault::Ocp, DriveFault::Ovp, DriveFault::I2c}) TEST_ASSERT_NOT_NULL(toString(f));
	TEST_ASSERT_EQUAL_STRING("ramp", toString(DriveStatus::Ramp));
}

int main(int, char **) {
	UNITY_BEGIN();
	RUN_TEST(test_strip_positions);
	RUN_TEST(test_config_round_trip);
	RUN_TEST(test_schedule_round_trip);
	RUN_TEST(test_persisted_state_round_trip);
	RUN_TEST(test_persisted_preview_saves_prev_mode);
	RUN_TEST(test_persisted_corrupt_is_lenient);
	RUN_TEST(test_non_object_body);
	RUN_TEST(test_wrong_types);
	RUN_TEST(test_bad_enums);
	RUN_TEST(test_limits);
	RUN_TEST(test_channel_rules);
	RUN_TEST(test_duplicates);
	RUN_TEST(test_clamping);
	RUN_TEST(test_keys_sorted);
	RUN_TEST(test_missing_optionals_keep_defaults);
	RUN_TEST(test_schedule_version);
	RUN_TEST(test_preview_null_absent_object);
	RUN_TEST(test_state_patch_fields);
	RUN_TEST(test_time_set);
	RUN_TEST(test_wifi_set);
	RUN_TEST(test_json_number_precision);
	RUN_TEST(test_enum_strings);
	RUN_TEST(test_radio_config);
	RUN_TEST(test_panel_led_config);
	RUN_TEST(test_drive_config);
	RUN_TEST(test_module_kind_and_power);
	RUN_TEST(test_radio_request_and_status);
	return UNITY_END();
}
