// Controller: HTTP-style API, client messages, panel actions, identify, thermal, compact state.
#include "common/fake_platform.h"
#include "core/controller.h"

#include <ArduinoJson.h>
#include <unity.h>

#include <cmath>
#include <cstring>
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

/** Parsed JSON text; fails the test when the text is not valid JSON. */
struct Json {
	JsonDocument doc;
	explicit Json(const std::string &text) {
		const DeserializationError e = deserializeJson(doc, text);
		if (e) {
			std::string msg = std::string("response is not JSON (") + e.c_str() + "): " + text;
			TEST_FAIL_MESSAGE(msg.c_str());
		}
	}
	JsonVariantConst operator[](const char *k) const { return doc[k]; }
};

static ApiResponse call(Controller &c, const char *method, const char *path, const std::string &body = "",
                        uint64_t now = 1000) {
	return c.handle(method, path, body.data(), body.size(), now);
}

static Json ack(Controller &c, const std::string &msg, uint64_t now = 1000, int *hz = nullptr) {
	return Json(c.handleClientMsg(msg.data(), msg.size(), now, hz));
}

static void settle(Controller &c, int frames = 200, uint64_t startMs = 0) {
	c.tick(startMs);
	for (int i = 0; i < frames; i++) c.frame(startMs + (uint64_t)(i + 1) * 20, 20, (startMs + (i + 1) * 20) / 1000.0);
}

// ---------------------------------------------------------------- HTTP routes
static void test_get_info() {
	FakePlatform p;
	Controller c(p);
	ApiResponse r = call(c, "GET", "/api/info");
	TEST_ASSERT_EQUAL_INT(200, r.status);
	Json j(r.body);
	TEST_ASSERT_EQUAL_STRING("al-000000000000", j["id"].as<const char *>());
	TEST_ASSERT_EQUAL_STRING("aqualight-brain", j["model"].as<const char *>());
	TEST_ASSERT_EQUAL_INT(1, j["protocol"].as<int>());
	TEST_ASSERT_EQUAL_UINT32(4, j["modules"].as<JsonArrayConst>().size());
	TEST_ASSERT_EQUAL_STRING("AquaLight", j["name"].as<const char *>());
}

static void test_get_state_shape() {
	FakePlatform p;
	Controller c(p);
	Json j(call(c, "GET", "/api/state").body);
	TEST_ASSERT_TRUE(j["power"].as<bool>());
	TEST_ASSERT_EQUAL_STRING("schedule", j["mode"].as<const char *>());
	TEST_ASSERT_EQUAL_UINT32(4, j["strips"].as<JsonArrayConst>().size());
	TEST_ASSERT_TRUE(j["preview"].isNull());
	TEST_ASSERT_TRUE(j["time"].is<JsonObjectConst>());
	TEST_ASSERT_FALSE(j["time"]["valid"].as<bool>());
	TEST_ASSERT_EQUAL_UINT32(4, j["modules"].as<JsonArrayConst>().size());
	TEST_ASSERT_TRUE(j["rssi"].isNull());
	TEST_ASSERT_TRUE(j["strips"][0]["current"].is<JsonObjectConst>());
	TEST_ASSERT_TRUE(j["strips"][0]["target"].is<JsonObjectConst>());
	c.net.hasRssi = true;
	c.net.rssi = -61;
	Json k(c.stateJson());
	TEST_ASSERT_EQUAL_INT(-61, k["rssi"].as<int>());
}

static void test_404_405() {
	FakePlatform p;
	Controller c(p);
	TEST_ASSERT_EQUAL_INT(404, call(c, "GET", "/api/nope").status);
	TEST_ASSERT_EQUAL_INT(404, call(c, "GET", "/").status);
	TEST_ASSERT_EQUAL_INT(405, call(c, "GET", "/api/wifi").status);
	TEST_ASSERT_EQUAL_INT(405, call(c, "POST", "/api/config").status);
	TEST_ASSERT_EQUAL_INT(405, call(c, "PUT", "/api/state").status);
	TEST_ASSERT_EQUAL_INT(405, call(c, "GET", "/api/reboot").status);
	TEST_ASSERT_EQUAL_INT(405, call(c, "DELETE", "/api/info").status);
	Json j(call(c, "GET", "/api/nope").body);
	TEST_ASSERT_TRUE(j["error"].is<const char *>());
}

static void test_state_invalid_json() {
	FakePlatform p;
	Controller c(p);
	ApiResponse r = call(c, "POST", "/api/state", "{not json");
	TEST_ASSERT_EQUAL_INT(400, r.status);
	Json j(r.body);
	TEST_ASSERT_TRUE(j["error"].is<const char *>());
	TEST_ASSERT_EQUAL_INT(400, call(c, "POST", "/api/state", "").status);
	ApiResponse bad = call(c, "POST", "/api/state", "{\"mode\":\"disco\"}");
	TEST_ASSERT_EQUAL_INT(400, bad.status);
	TEST_ASSERT_TRUE(Json(bad.body)["error"].as<std::string>().find("mode") != std::string::npos);
	TEST_ASSERT_FALSE(c.stateDirty);
}

static void test_state_patch_and_save_due() {
	FakePlatform p;
	Controller c(p);
	TEST_ASSERT_FALSE(c.stateDirty);
	ApiResponse r = call(c, "POST", "/api/state", "{\"master\":0.5}", 1000);
	TEST_ASSERT_EQUAL_INT(200, r.status);
	expectNear(0.5, c.engine.state.master, 1e-9, "master");
	expectNear(0.5, Json(r.body)["master"].as<double>(), 1e-9, "response master");
	TEST_ASSERT_TRUE(c.stateDirty);
	TEST_ASSERT_TRUE(c.tickPending());
	TEST_ASSERT_FALSE(c.stateSaveDue(1000));
	TEST_ASSERT_FALSE(c.stateSaveDue(5999));
	TEST_ASSERT_TRUE(c.stateSaveDue(6000));
	// a later change restarts the delay
	call(c, "POST", "/api/state", "{\"master\":0.6}", 5000);
	TEST_ASSERT_FALSE(c.stateSaveDue(6000));
	TEST_ASSERT_TRUE(c.stateSaveDue(10000));
}

static void test_put_schedule() {
	FakePlatform p;
	Controller c(p);
	const std::string body = c.scheduleJson();
	ApiResponse r = call(c, "PUT", "/api/schedule", body);
	TEST_ASSERT_EQUAL_INT(200, r.status);
	Json j(r.body);
	TEST_ASSERT_TRUE(j["ok"].as<bool>());
	TEST_ASSERT_TRUE(j["bytes"].as<int>() > 0);
	TEST_ASSERT_TRUE(c.scheduleDirty);
	TEST_ASSERT_EQUAL_UINT32(1, c.events.size());
	TEST_ASSERT_EQUAL_STRING("schedule", c.events.back().event.c_str());

	// GET returns what was stored
	Json g(call(c, "GET", "/api/schedule").body);
	TEST_ASSERT_EQUAL_UINT32(4, g["timelines"].as<JsonArrayConst>().size());
}

static void test_put_schedule_too_many_keys() {
	FakePlatform p;
	Controller c(p);
	std::string body = "{\"timelines\":[{\"strip\":0,\"keys\":[";
	for (int i = 0; i < 49; i++) {
		if (i) body += ",";
		body += "{\"t\":" + std::to_string(i * 10) + ",\"c\":{}}";
	}
	body += "]}]}";
	ApiResponse r = call(c, "PUT", "/api/schedule", body);
	TEST_ASSERT_EQUAL_INT(400, r.status);
	TEST_ASSERT_TRUE(Json(r.body)["error"].as<std::string>().find("keys") != std::string::npos);
	TEST_ASSERT_FALSE(c.scheduleDirty);
	TEST_ASSERT_TRUE(c.events.empty());
	TEST_ASSERT_EQUAL_STRING("Reef day", c.schedule.name.c_str()); // unchanged
}

static void test_put_config() {
	FakePlatform p;
	Controller c(p);
	ApiResponse r = call(c, "PUT", "/api/config", "{\"name\":\"Tank\"}");
	TEST_ASSERT_EQUAL_INT(200, r.status);
	TEST_ASSERT_TRUE(c.configDirty);
	TEST_ASSERT_FALSE(c.hardwareDirty);
	TEST_ASSERT_FALSE(c.ntpDirty);
	TEST_ASSERT_EQUAL_STRING("Tank", c.cfg.name.c_str());
	TEST_ASSERT_EQUAL_STRING("Tank", Json(r.body)["name"].as<const char *>());
	TEST_ASSERT_EQUAL_UINT32(4, c.cfg.strips.size());

	call(c, "PUT", "/api/config", "{\"pwmHz\":1000}");
	TEST_ASSERT_TRUE(c.hardwareDirty);
	TEST_ASSERT_EQUAL_UINT32(1000, c.cfg.pwmHz);

	call(c, "PUT", "/api/config", "{\"tz\":\"CET-1CEST\"}");
	TEST_ASSERT_TRUE(c.ntpDirty);
	TEST_ASSERT_EQUAL_STRING("CET-1CEST", p.tz.c_str());

	TEST_ASSERT_EQUAL_INT(400, call(c, "PUT", "/api/config", "{\"pwmHz\":\"x\"}").status);
	TEST_ASSERT_EQUAL_UINT32(1000, c.cfg.pwmHz);
}

static void test_post_time() {
	FakePlatform p;
	Controller c(p);
	ApiResponse r = call(c, "POST", "/api/time", "{\"epoch\":1750000000,\"tz\":\"EST5EDT\"}");
	TEST_ASSERT_EQUAL_INT(200, r.status);
	TEST_ASSERT_EQUAL_INT64(1750000000, p.clock);
	TEST_ASSERT_EQUAL_STRING("EST5EDT", p.tz.c_str());
	TEST_ASSERT_EQUAL_STRING("EST5EDT", c.cfg.tz.c_str());
	TEST_ASSERT_TRUE(c.time.valid);
	TEST_ASSERT_TRUE(c.time.source == TimeSource::Api);
	TEST_ASSERT_EQUAL_INT32(36400, c.time.tod); // 15:06:40 UTC - 5 h
	TEST_ASSERT_TRUE(c.configDirty);
	TEST_ASSERT_TRUE(c.ntpDirty);
	Json j(r.body);
	TEST_ASSERT_TRUE(j["valid"].as<bool>());
	TEST_ASSERT_EQUAL_STRING("api", j["source"].as<const char *>());
	TEST_ASSERT_EQUAL_INT(400, call(c, "POST", "/api/time", "{\"tz\":\"UTC0\"}").status);
}

static void test_post_wifi_identify_reboot() {
	FakePlatform p;
	Controller c(p);
	TEST_ASSERT_EQUAL_INT(200, call(c, "POST", "/api/wifi", "{\"ssid\":\"home\",\"pass\":\"hunter22!\"}").status);
	TEST_ASSERT_EQUAL_STRING("home", p.ssid.c_str());
	TEST_ASSERT_EQUAL_STRING("hunter22!", p.pass.c_str());
	TEST_ASSERT_EQUAL_INT(400, call(c, "POST", "/api/wifi", "{\"ssid\":\"\"}").status);
	TEST_ASSERT_EQUAL_INT(0, p.reboots);
	ApiResponse r = call(c, "POST", "/api/reboot");
	TEST_ASSERT_EQUAL_INT(200, r.status);
	TEST_ASSERT_EQUAL_STRING("{\"ok\":true}", r.body.c_str());
	TEST_ASSERT_EQUAL_INT(1, p.reboots);
	TEST_ASSERT_EQUAL_INT(200, call(c, "POST", "/api/identify").status);
	TEST_ASSERT_TRUE(c.identifyActive(1100));
}

static void test_body_too_large() {
	FakePlatform p;
	Controller c(p);
	const std::string big(MAX_BODY_BYTES + 1, ' ');
	TEST_ASSERT_EQUAL_INT(413, call(c, "POST", "/api/state", big).status);
	TEST_ASSERT_EQUAL_INT(413, call(c, "PUT", "/api/schedule", big).status);
	TEST_ASSERT_EQUAL_INT(413, call(c, "POST", "/api/wifi", big).status);
}

static void test_get_config_and_time() {
	FakePlatform p;
	Controller c(p);
	Json cfg(call(c, "GET", "/api/config").body);
	TEST_ASSERT_EQUAL_UINT32(4, cfg["strips"].as<JsonArrayConst>().size());
	TEST_ASSERT_EQUAL_UINT32(1500, cfg["pwmHz"].as<uint32_t>());
	Json t(call(c, "GET", "/api/time").body);
	TEST_ASSERT_FALSE(t["valid"].as<bool>());
	TEST_ASSERT_EQUAL_STRING("none", t["source"].as<const char *>());
}

// ---------------------------------------------------------------- client messages
static void test_msg_hello_and_state() {
	FakePlatform p;
	Controller c(p);
	Json h = ack(c, "{\"type\":\"hello\"}");
	TEST_ASSERT_EQUAL_STRING("ack", h["type"].as<const char *>());
	TEST_ASSERT_EQUAL_STRING("hello", h["op"].as<const char *>());
	TEST_ASSERT_TRUE(h["ok"].as<bool>());

	Json s = ack(c, "{\"type\":\"state\",\"data\":{\"master\":0.3,\"power\":false}}");
	TEST_ASSERT_TRUE(s["ok"].as<bool>());
	TEST_ASSERT_EQUAL_STRING("state", s["op"].as<const char *>());
	expectNear(0.3, c.engine.state.master, 1e-9, "master");
	TEST_ASSERT_FALSE(c.engine.state.power);
	TEST_ASSERT_TRUE(c.stateDirty);

	Json bad = ack(c, "{\"type\":\"state\",\"data\":{\"master\":\"x\"}}");
	TEST_ASSERT_FALSE(bad["ok"].as<bool>());
	TEST_ASSERT_TRUE(bad["error"].as<std::string>().find("master") != std::string::npos);
}

static void test_msg_subscribe() {
	FakePlatform p;
	Controller c(p);
	int hz = 5;
	Json a = ack(c, "{\"type\":\"subscribe\",\"hz\":50}", 0, &hz);
	TEST_ASSERT_TRUE(a["ok"].as<bool>());
	TEST_ASSERT_EQUAL_INT(20, hz);
	bool awake = true;
	ack(c, "{\"type\":\"subscribe\",\"hz\":0}", 0, &hz);
	TEST_ASSERT_EQUAL_INT(0, hz); // 0 = pushes only after a change
	std::string m = "{\"type\":\"subscribe\",\"hz\":4,\"awake\":true}";
	c.handleClientMsg(m.data(), m.size(), 0, &hz, &awake);
	TEST_ASSERT_EQUAL_INT(4, hz);
	TEST_ASSERT_TRUE(awake);
	m = "{\"type\":\"subscribe\",\"hz\":0}";
	c.handleClientMsg(m.data(), m.size(), 0, &hz, &awake);
	TEST_ASSERT_FALSE(awake); // absent = false
	m = "{\"type\":\"subscribe\",\"hz\":1,\"awake\":\"yes\"}";
	Json badAwake = Json(c.handleClientMsg(m.data(), m.size(), 0, &hz, &awake));
	TEST_ASSERT_FALSE(badAwake["ok"].as<bool>());
	ack(c, "{\"type\":\"subscribe\",\"hz\":10}", 0, &hz);
	TEST_ASSERT_EQUAL_INT(10, hz);
	hz = 7;
	Json bad = ack(c, "{\"type\":\"subscribe\",\"hz\":\"fast\"}", 0, &hz);
	TEST_ASSERT_FALSE(bad["ok"].as<bool>());
	TEST_ASSERT_EQUAL_INT(7, hz);
}

static void test_msg_errors() {
	FakePlatform p;
	Controller c(p);
	Json u = ack(c, "{\"type\":\"dance\"}");
	TEST_ASSERT_FALSE(u["ok"].as<bool>());
	TEST_ASSERT_EQUAL_STRING("dance", u["op"].as<const char *>());
	TEST_ASSERT_TRUE(u["error"].is<const char *>());
	Json b = ack(c, "{oops");
	TEST_ASSERT_FALSE(b["ok"].as<bool>());
	TEST_ASSERT_EQUAL_STRING("unknown", b["op"].as<const char *>());
	Json n = ack(c, "[1]");
	TEST_ASSERT_FALSE(n["ok"].as<bool>());
	Json t = ack(c, "{\"type\":\"time\",\"data\":{\"epoch\":1750000000}}");
	TEST_ASSERT_TRUE(t["ok"].as<bool>());
	TEST_ASSERT_EQUAL_INT64(1750000000, p.clock);
	Json w = ack(c, "{\"type\":\"wifi\",\"data\":{\"ssid\":\"x\",\"pass\":\"short\"}}");
	TEST_ASSERT_FALSE(w["ok"].as<bool>());
	Json i = ack(c, "{\"type\":\"identify\"}", 500);
	TEST_ASSERT_TRUE(i["ok"].as<bool>());
	TEST_ASSERT_TRUE(c.identifyActive(600));
}

static std::string putMsg(const char *path, int seq, bool last, const std::string &chunk) {
	JsonDocument d;
	d["type"] = "put";
	d["path"] = path;
	d["seq"] = seq;
	d["last"] = last;
	d["chunk"] = chunk;
	std::string s;
	serializeJson(d, s);
	return s;
}

static void test_msg_chunked_put() {
	FakePlatform p;
	Controller c(p);
	Schedule modified = c.schedule;
	modified.name = "Chunked";
	JsonDocument d;
	writeSchedule(d.to<JsonObject>(), modified);
	std::string body;
	serializeJson(d, body);
	const size_t a = body.size() / 3, b = 2 * body.size() / 3;

	TEST_ASSERT_TRUE(ack(c, putMsg("/api/schedule", 0, false, body.substr(0, a)))["ok"].as<bool>());
	TEST_ASSERT_TRUE(ack(c, putMsg("/api/schedule", 1, false, body.substr(a, b - a)))["ok"].as<bool>());
	TEST_ASSERT_EQUAL_STRING("Reef day", c.schedule.name.c_str()); // not applied yet
	Json last = ack(c, putMsg("/api/schedule", 2, true, body.substr(b)));
	TEST_ASSERT_TRUE_MESSAGE(last["ok"].as<bool>(), last["error"] | "no error text");
	TEST_ASSERT_EQUAL_STRING("Chunked", c.schedule.name.c_str());
	TEST_ASSERT_TRUE(c.scheduleDirty);
}

static void test_msg_chunk_out_of_sequence() {
	FakePlatform p;
	Controller c(p);
	TEST_ASSERT_TRUE(ack(c, putMsg("/api/state", 0, false, "{\"master\":"))["ok"].as<bool>());
	Json skip = ack(c, putMsg("/api/state", 2, true, "0.2}"));
	TEST_ASSERT_FALSE(skip["ok"].as<bool>());
	TEST_ASSERT_TRUE(skip["error"].as<std::string>().find("sequence") != std::string::npos);
	// the upload was reset: the "correct" next chunk is rejected too
	Json again = ack(c, putMsg("/api/state", 1, true, "0.2}"));
	TEST_ASSERT_FALSE(again["ok"].as<bool>());
	expectNear(1.0, c.engine.state.master, 1e-9, "master untouched");
	// a fresh upload starting at seq 0 works
	TEST_ASSERT_TRUE(ack(c, putMsg("/api/state", 0, true, "{\"master\":0.2}"))["ok"].as<bool>());
	expectNear(0.2, c.engine.state.master, 1e-9, "master");
	// invalid path and invalid payload
	TEST_ASSERT_FALSE(ack(c, putMsg("/api/reboot", 0, true, "{}"))["ok"].as<bool>());
	Json badBody = ack(c, putMsg("/api/state", 0, true, "{\"master\":\"x\"}"));
	TEST_ASSERT_FALSE(badBody["ok"].as<bool>());
	TEST_ASSERT_TRUE(badBody["error"].as<std::string>().find("master") != std::string::npos);
}

// ---------------------------------------------------------------- panel
static const char *lastButton(Controller &c) {
	TEST_ASSERT_FALSE(c.events.empty());
	TEST_ASSERT_EQUAL_STRING("button", c.events.back().event.c_str());
	return c.events.back().detail.c_str();
}

static void test_panel_power() {
	FakePlatform p;
	Controller c(p);
	c.panel(PanelAction::PowerToggle, 100);
	TEST_ASSERT_FALSE(c.engine.state.power);
	TEST_ASSERT_EQUAL_STRING("power", lastButton(c));
	TEST_ASSERT_TRUE(c.stateDirty);
	c.panel(PanelAction::PowerToggle, 200);
	TEST_ASSERT_TRUE(c.engine.state.power);

	c.panel(PanelAction::AllOff, 300);
	TEST_ASSERT_FALSE(c.engine.state.power);
	TEST_ASSERT_EQUAL_INT((int)Mode::Off, (int)c.engine.state.mode);
	TEST_ASSERT_EQUAL_STRING("power-long", lastButton(c));
	c.panel(PanelAction::PowerToggle, 400);
	TEST_ASSERT_TRUE(c.engine.state.power);
	TEST_ASSERT_EQUAL_INT((int)Mode::Schedule, (int)c.engine.state.mode);
}

static void test_panel_mode_cycle() {
	FakePlatform p;
	Controller c(p);
	settle(c, 5);
	TEST_ASSERT_EQUAL_UINT32(4, c.scenes.size());
	// Schedule -> Scene 1 .. Scene 4 -> Schedule
	for (int k = 0; k < 4; k++) {
		c.panel(PanelAction::ModeCycle, 100 + k);
		TEST_ASSERT_EQUAL_INT((int)Mode::Static, (int)c.engine.state.mode);
		TEST_ASSERT_EQUAL_INT(k, c.sceneIndex);
		TEST_ASSERT_EQUAL_UINT32(c.scenes[k].strips.size(), c.engine.state.statics.size());
		TEST_ASSERT_EQUAL_INT((int)c.scenes[k].effect.type, (int)c.engine.state.staticEffect.type);
	}
	TEST_ASSERT_EQUAL_STRING("mode", lastButton(c));
	TEST_ASSERT_EQUAL_STRING("panel", Json(c.stateJson())["lastChange"].as<const char *>());
	c.panel(PanelAction::ModeCycle, 200);
	TEST_ASSERT_EQUAL_INT((int)Mode::Schedule, (int)c.engine.state.mode);
	TEST_ASSERT_EQUAL_INT(-1, c.sceneIndex);
	// off -> schedule (and power on)
	c.panel(PanelAction::AllOff, 300);
	c.panel(PanelAction::ModeCycle, 400);
	TEST_ASSERT_TRUE(c.engine.state.power);
	TEST_ASSERT_EQUAL_INT((int)Mode::Schedule, (int)c.engine.state.mode);
}

static void test_scene_patch_and_last_change() {
	FakePlatform p;
	Controller c(p);
	TEST_ASSERT_EQUAL_STRING("boot", Json(c.stateJson())["lastChange"].as<const char *>());
	// custom static first: a scene replaces all strips
	TEST_ASSERT_EQUAL_INT(200, call(c, "POST", "/api/state",
	                                "{\"static\":[{\"strip\":9,\"c\":{\"r\":1,\"g\":0,\"b\":0,\"w\":0},\"i\":1}]}")
	                               .status);
	TEST_ASSERT_EQUAL_INT(-1, c.sceneIndex);
	ApiResponse r = call(c, "POST", "/api/state", "{\"scene\":2}");
	TEST_ASSERT_EQUAL_INT(200, r.status);
	Json st(r.body);
	TEST_ASSERT_EQUAL_INT(2, st["sceneIndex"].as<int>());
	TEST_ASSERT_EQUAL_STRING("app", st["lastChange"].as<const char *>());
	TEST_ASSERT_EQUAL_STRING("static", st["mode"].as<const char *>());
	TEST_ASSERT_EQUAL_UINT32(c.scenes[2].strips.size(), c.engine.state.statics.size());
	for (const StaticStrip &s : c.engine.state.statics) TEST_ASSERT_TRUE(s.strip != 9);
	// unknown scene index -> 400; out of range -> 400
	TEST_ASSERT_EQUAL_INT(400, call(c, "POST", "/api/state", "{\"scene\":5}").status);
	TEST_ASSERT_EQUAL_INT(400, call(c, "POST", "/api/state", "{\"scene\":8}").status);
	TEST_ASSERT_FALSE(ack(c, "{\"type\":\"state\",\"data\":{\"scene\":6}}")["ok"].as<bool>());
	// custom static colors clear the scene index
	call(c, "POST", "/api/state", "{\"static\":[{\"strip\":0,\"c\":{\"r\":0,\"g\":0,\"b\":0,\"w\":1},\"i\":1}]}");
	TEST_ASSERT_EQUAL_INT(-1, c.sceneIndex);
	// panel then app: latest wins
	c.panel(PanelAction::EffectsUp, 2000);
	TEST_ASSERT_EQUAL_STRING("panel", Json(c.stateJson())["lastChange"].as<const char *>());
	ack(c, "{\"type\":\"state\",\"data\":{\"master\":0.4}}");
	TEST_ASSERT_EQUAL_STRING("app", Json(c.stateJson())["lastChange"].as<const char *>());
}

static void test_schedule_put_switches_to_schedule() {
	FakePlatform p;
	Controller c(p);
	call(c, "POST", "/api/state", "{\"scene\":0}");
	TEST_ASSERT_EQUAL_INT((int)Mode::Static, (int)c.engine.state.mode);
	TEST_ASSERT_EQUAL_INT(200, call(c, "PUT", "/api/schedule", "{\"name\":\"New\",\"timelines\":[]}").status);
	TEST_ASSERT_EQUAL_INT((int)Mode::Schedule, (int)c.engine.state.mode);
	TEST_ASSERT_EQUAL_INT(-1, c.sceneIndex);
	TEST_ASSERT_EQUAL(ChangeSource::App, c.lastChange);
}

static void test_scenes_api() {
	FakePlatform p;
	Controller c(p);
	ApiResponse r = call(c, "GET", "/api/scenes");
	TEST_ASSERT_EQUAL_INT(200, r.status);
	Json list(r.body);
	TEST_ASSERT_EQUAL_UINT32(4, list.doc.size());
	TEST_ASSERT_EQUAL_STRING("Daylight", list.doc[0]["name"].as<const char *>());
	TEST_ASSERT_EQUAL_STRING("Moonlight", list.doc[3]["name"].as<const char *>());
	// show scene 1, then upload 2 scenes with an edited scene 1: applied at once
	call(c, "POST", "/api/state", "{\"scene\":1}");
	const std::string two = "[{\"name\":\"A\",\"strips\":[]},{\"name\":\"Blue\",\"strips\":[{\"strip\":1,"
	                        "\"c\":{\"r\":0,\"g\":0,\"b\":1,\"w\":0},\"i\":0.5}],\"effect\":{\"type\":\"breathe\",\"level\":0.5}}]";
	r = call(c, "PUT", "/api/scenes", two);
	TEST_ASSERT_EQUAL_INT(200, r.status);
	TEST_ASSERT_EQUAL_STRING("{\"ok\":true}", r.body.c_str());
	TEST_ASSERT_TRUE(c.scenesDirty);
	TEST_ASSERT_EQUAL_UINT32(2, c.scenes.size());
	TEST_ASSERT_EQUAL_INT(1, c.sceneIndex);
	TEST_ASSERT_EQUAL_UINT32(1, c.engine.state.statics.size());
	TEST_ASSERT_EQUAL_INT((int)EffectType::Breathe, (int)c.engine.state.staticEffect.type);
	// shrinking below the shown index drops it
	r = call(c, "PUT", "/api/scenes", "[{\"name\":\"Only\",\"strips\":[]}]");
	TEST_ASSERT_EQUAL_INT(-1, c.sceneIndex);
	// validation
	TEST_ASSERT_EQUAL_INT(400, call(c, "PUT", "/api/scenes", "{}").status);
	std::string nine = "[";
	for (int i = 0; i < 9; i++) nine += std::string(i ? "," : "") + "{\"name\":\"S\",\"strips\":[]}";
	nine += "]";
	TEST_ASSERT_EQUAL_INT(400, call(c, "PUT", "/api/scenes", nine).status);
	TEST_ASSERT_EQUAL_INT(400, call(c, "PUT", "/api/scenes", "[{\"strips\":[{\"strip\":\"x\"}]}]").status);
	// persistence round trip
	Controller d(p);
	const std::string js = c.scenesJson();
	TEST_ASSERT_TRUE(d.loadScenes(js.data(), js.size()));
	TEST_ASSERT_EQUAL_STRING("Only", d.scenes[0].name.c_str());
}

static void test_scene_index_persisted() {
	FakePlatform p;
	Controller c(p);
	call(c, "POST", "/api/state", "{\"scene\":3}");
	const std::string st = c.persistedStateJson();
	Controller d(p);
	TEST_ASSERT_TRUE(d.loadState(st.data(), st.size()));
	TEST_ASSERT_EQUAL_INT(3, d.sceneIndex);
	TEST_ASSERT_EQUAL_INT((int)Mode::Static, (int)d.engine.state.mode);
}

static void test_panel_effects_level() {
	FakePlatform p;
	Controller c(p);
	c.panel(PanelAction::EffectsDown, 100);
	expectNear(0.9, c.engine.state.effectsLevel, 1e-9, "effects 0.9");
	c.panel(PanelAction::EffectsDown, 200);
	expectNear(0.8, c.engine.state.effectsLevel, 1e-9, "effects 0.8");
	c.panel(PanelAction::EffectsUp, 300);
	expectNear(0.9, c.engine.state.effectsLevel, 1e-9, "effects 0.9 again");
	TEST_ASSERT_EQUAL_STRING("mode+up", lastButton(c));
}

static void test_panel_master_and_effects() {
	FakePlatform p;
	Controller c(p);
	c.panel(PanelAction::MasterUp, 100);
	expectNear(1.0, c.engine.state.master, 1e-9, "master stays 1");
	c.panel(PanelAction::MasterDown, 200);
	expectNear(0.9, c.engine.state.master, 1e-9, "master 0.9");
	TEST_ASSERT_EQUAL_STRING("down", lastButton(c));
	c.panel(PanelAction::MasterDownFine, 300);
	expectNear(0.88, c.engine.state.master, 1e-9, "master 0.88");
	TEST_ASSERT_EQUAL_STRING("down-hold", lastButton(c));
	c.panel(PanelAction::MasterUpFine, 400);
	expectNear(0.9, c.engine.state.master, 1e-9, "master back to 0.9");
	for (int i = 0; i < 20; i++) c.panel(PanelAction::MasterDown, 500);
	expectNear(0.0, c.engine.state.master, 1e-9, "master floor");

	TEST_ASSERT_TRUE(c.engine.state.effectsEnabled);
	c.panel(PanelAction::EffectsToggle, 600);
	TEST_ASSERT_FALSE(c.engine.state.effectsEnabled);
	TEST_ASSERT_EQUAL_STRING("mode-long", lastButton(c));
	c.panel(PanelAction::EffectsToggle, 700);
	TEST_ASSERT_TRUE(c.engine.state.effectsEnabled);
}

static void test_panel_wifi_reset_and_none() {
	FakePlatform p;
	Controller c(p);
	c.panel(PanelAction::None, 0);
	TEST_ASSERT_TRUE(c.events.empty());
	c.panel(PanelAction::WifiReset, 0);
	TEST_ASSERT_EQUAL_INT(1, p.forgets);
	TEST_ASSERT_EQUAL_STRING("boot-long", lastButton(c));
	TEST_ASSERT_FALSE(c.stateDirty);
}

static void test_event_queue_capped() {
	FakePlatform p;
	Controller c(p);
	for (int i = 0; i < 40; i++) c.panel(PanelAction::EffectsToggle, (uint64_t)i);
	TEST_ASSERT_EQUAL_UINT32(Controller::MAX_EVENTS, c.events.size());
}

// ---------------------------------------------------------------- identify, time, modules
static void test_identify_blink() {
	FakePlatform p;
	Controller c(p);
	c.engine.state.effectsEnabled = false; // keep the baseline deterministic
	settle(c, 200, 0);
	const std::vector<uint16_t> baseline = c.pwm();
	TEST_ASSERT_TRUE(baseline[3] > 0); // white strip is lit at 12:00

	const uint64_t t0 = 100000;
	call(c, "POST", "/api/identify", "", t0);
	c.frame(t0 + 100, 20, 0);
	for (const StripConfig &s : c.cfg.strips)
		for (int ch : s.channels) TEST_ASSERT_EQUAL_UINT16(2048, c.pwm()[ch]);
	c.frame(t0 + 500, 20, 0);
	for (const StripConfig &s : c.cfg.strips)
		for (int ch : s.channels) TEST_ASSERT_EQUAL_UINT16(0, c.pwm()[ch]);
	c.frame(t0 + 900, 20, 0);
	TEST_ASSERT_EQUAL_UINT16(2048, c.pwm()[3]);
	TEST_ASSERT_TRUE(c.identifyActive(t0 + 2399));
	c.frame(t0 + 2400, 20, 0);
	TEST_ASSERT_FALSE(c.identifyActive(t0 + 2400));
	for (size_t i = 0; i < baseline.size(); i++) TEST_ASSERT_EQUAL_UINT16(baseline[i], c.pwm()[i]);
}

static void test_identify_skips_disabled_strips() {
	FakePlatform p;
	Controller c(p);
	c.cfg.strips[1].enabled = false;
	call(c, "POST", "/api/identify", "", 0);
	c.frame(100, 20, 0);
	TEST_ASSERT_EQUAL_UINT16(2048, c.pwm()[c.cfg.strips[0].channels[0]]);
	TEST_ASSERT_EQUAL_UINT16(0, c.pwm()[c.cfg.strips[1].channels[0]]);
}

static void test_invalid_time_uses_noon() {
	FakePlatform p;
	Controller c(p);
	c.engine.state.effectsEnabled = false;
	TEST_ASSERT_FALSE(c.time.valid);
	settle(c, 300, 0);
	for (int s = 0; s < 4; s++) {
		const Color expect = sampleTimeline(c.schedule.timelines[s].keys, FALLBACK_TOD);
		const Color &got = c.engine.targets[s];
		expectNear(expect.r, got.r, 1e-5, "r");
		expectNear(expect.g, got.g, 1e-5, "g");
		expectNear(expect.b, got.b, 1e-5, "b");
		expectNear(expect.w, got.w, 1e-5, "w");
	}
	// with a valid clock at a different time of day the targets move
	c.updateClock(3 * 3600, true, TimeSource::Api); // 03:00 UTC, FakePlatform tz is UTC0
	c.tick(10000);
	const Color night = sampleTimeline(c.schedule.timelines[1].keys, 3 * 3600);
	expectNear(night.b, c.engine.targets[1].b, 1e-5, "night b");
	TEST_ASSERT_TRUE(std::fabs(night.b - sampleTimeline(c.schedule.timelines[1].keys, FALLBACK_TOD).b) > 0.05);
}

static void test_update_clock() {
	FakePlatform p;
	p.tz = "<+0530>-5:30";
	Controller c(p);
	c.updateClock(86400LL * 20000 + 3600, true, TimeSource::Ntp);
	TEST_ASSERT_TRUE(c.time.valid);
	TEST_ASSERT_TRUE(c.time.source == TimeSource::Ntp);
	TEST_ASSERT_EQUAL_INT32(3600 + 19800, c.time.tod);
	c.updateClock(0, false, TimeSource::Ntp);
	TEST_ASSERT_FALSE(c.time.valid);
	TEST_ASSERT_TRUE(c.time.source == TimeSource::None);
}

static void test_modules_and_thermal() {
	FakePlatform p;
	Controller c(p);
	TEST_ASSERT_FALSE(c.anyModule());
	TEST_ASSERT_TRUE(std::isnan(c.maxTempC()));

	c.setModule(0, true, false, 0);
	TEST_ASSERT_EQUAL_UINT32(1, c.events.size());
	TEST_ASSERT_EQUAL_STRING("module", c.events.back().event.c_str());
	TEST_ASSERT_TRUE(c.events.back().detail.find("connected") != std::string::npos);
	TEST_ASSERT_TRUE(c.anyModule());
	TEST_ASSERT_TRUE(std::isnan(c.maxTempC())); // present but no sensor

	c.setModule(0, true, false, 0); // unchanged: no event
	TEST_ASSERT_EQUAL_UINT32(1, c.events.size());
	c.setModule(9, true, true, 20); // out of range: ignored
	TEST_ASSERT_EQUAL_INT(1, c.moduleCount());

	c.setModule(1, true, true, 40);
	c.setModule(2, true, true, 55);
	TEST_ASSERT_EQUAL_INT(3, c.moduleCount());
	expectNear(55, c.maxTempC(), 1e-6, "maxTempC");
	c.events.clear();
	settle(c, 5);
	TEST_ASSERT_FALSE(c.thermalLimited());
	TEST_ASSERT_TRUE(c.events.empty());

	c.setModule(2, true, true, 80); // above thermalDerateC (70)
	c.events.clear();
	c.frame(1000, 20, 1);
	TEST_ASSERT_TRUE(c.thermalLimited());
	TEST_ASSERT_TRUE(c.outputs().limitScale < 1);
	TEST_ASSERT_EQUAL_UINT32(1, c.events.size());
	TEST_ASSERT_EQUAL_STRING("thermal", c.events.back().event.c_str());
	c.frame(1020, 20, 1); // no repeat event
	TEST_ASSERT_EQUAL_UINT32(1, c.events.size());

	c.setModule(2, false, false, 0); // module removed: back to normal
	c.events.clear();
	c.frame(1040, 20, 1);
	TEST_ASSERT_FALSE(c.thermalLimited());
	TEST_ASSERT_EQUAL_STRING("thermal", c.events.back().event.c_str());
}

// ---------------------------------------------------------------- compact state / persistence
static void test_compact_state_default() {
	FakePlatform p;
	Controller c(p);
	settle(c, 10);
	Json j(c.compactStateJson());
	TEST_ASSERT_TRUE(j["p"].is<int>());
	TEST_ASSERT_TRUE(j["m"].is<const char *>());
	TEST_ASSERT_TRUE(j["b"].is<double>());
	TEST_ASSERT_TRUE(j["e"].is<int>());
	TEST_ASSERT_TRUE(j["tod"].is<int>());
	TEST_ASSERT_EQUAL_INT(FALLBACK_TOD, j["tod"].as<int>());
	TEST_ASSERT_EQUAL_UINT32(4, j["c"].as<JsonArrayConst>().size());
	TEST_ASSERT_EQUAL_UINT32(5, j["c"][0].as<JsonArrayConst>().size());
}

static void test_compact_state_16_rgbww() {
	FakePlatform p;
	Controller c(p);
	c.cfg.strips.clear();
	for (int i = 0; i < MAX_STRIPS; i++) {
		c.cfg.strips.push_back(makeStrip(i, "S", StripType::Rgbww, (i * 4) % 60));
		c.engine.rendered[i] = makeColor(0.123456, 0.234567, 0.345678, 0.456789, 0.567891);
	}
	const std::string text = c.compactStateJson();
	TEST_ASSERT_TRUE_MESSAGE(text.size() <= 512, "compact state must fit one 512-byte attribute");
	TEST_ASSERT_TRUE(text.size() > 100);
	Json j(text);
	for (const char *k : {"p", "m", "b", "e", "tod", "c"}) TEST_ASSERT_FALSE_MESSAGE(j[k].isNull(), k);
	TEST_ASSERT_EQUAL_UINT32(16, j["c"].as<JsonArrayConst>().size());
	expectNear(0.12, j["c"][0][0].as<double>(), 0.0051, "value rounded");
}

static void test_load_and_persist() {
	FakePlatform p;
	Controller c(p);
	const std::string state = "{\"power\":false,\"mode\":\"static\",\"master\":0.4}";
	TEST_ASSERT_TRUE(c.loadState(state.data(), state.size()));
	TEST_ASSERT_FALSE(c.engine.state.power);
	expectNear(0.4, c.engine.state.master, 1e-9, "master");
	Json back(c.persistedStateJson());
	TEST_ASSERT_EQUAL_STRING("static", back["mode"].as<const char *>());
	TEST_ASSERT_FALSE(c.loadState("garbage", 7));
	TEST_ASSERT_FALSE(c.loadConfig("", 0));
	TEST_ASSERT_FALSE(c.loadConfig("{\"tickMs\":\"x\"}", 14));
	const std::string cfg = "{\"name\":\"Loaded\",\"tz\":\"CET-1CEST\"}";
	TEST_ASSERT_TRUE(c.loadConfig(cfg.data(), cfg.size()));
	TEST_ASSERT_EQUAL_STRING("Loaded", c.cfg.name.c_str());
	TEST_ASSERT_EQUAL_STRING("CET-1CEST", c.time.tz.c_str());
	TEST_ASSERT_EQUAL_UINT32(4, c.cfg.strips.size());
	TEST_ASSERT_FALSE(c.loadSchedule("[]", 2));
	const std::string sch = "{\"name\":\"Tiny\",\"timelines\":[]}";
	TEST_ASSERT_TRUE(c.loadSchedule(sch.data(), sch.size()));
	TEST_ASSERT_EQUAL_STRING("Tiny", c.schedule.name.c_str());
}


// ---------------------------------------------------------------- radio
static RadioInputs offline() {
	RadioInputs in;
	in.timeValid = true;
	in.hasCredentials = true;
	return in;
}

static void test_radio_route_and_info() {
	FakePlatform p;
	Controller c(p);
	c.radio.begin(c.cfg.radio, 0);
	c.radio.update(0, offline());
	Json info(call(c, "GET", "/api/info").body);
	TEST_ASSERT_EQUAL_STRING("ble", info["radio"]["mode"].as<const char *>());
	TEST_ASSERT_EQUAL_STRING("home", info["radio"]["network"].as<const char *>());
	TEST_ASSERT_EQUAL_STRING("off", info["radio"]["wifi"].as<const char *>());
	TEST_ASSERT_EQUAL_STRING("boot", info["radio"]["wake"].as<const char *>());
	TEST_ASSERT_TRUE(info["radio"]["ble"].as<bool>());
	TEST_ASSERT_EQUAL_INT(600, info["radio"]["sleepInS"].as<int>());
	TEST_ASSERT_EQUAL_INT(0, info["radio"]["apClients"].as<int>());

	ApiResponse g = call(c, "GET", "/api/radio");
	TEST_ASSERT_EQUAL_INT(200, g.status);
	TEST_ASSERT_EQUAL_STRING("boot", Json(g.body)["wake"].as<const char *>());

	// wake for 30 min: replies with the new status, pushes a radio event
	c.events.clear();
	ApiResponse w = call(c, "POST", "/api/radio", "{\"op\":\"wake\",\"min\":30}", 60000);
	TEST_ASSERT_EQUAL_INT(200, w.status);
	Json wj(w.body);
	TEST_ASSERT_EQUAL_STRING("app", wj["wake"].as<const char *>());
	TEST_ASSERT_EQUAL_INT(1800, wj["sleepInS"].as<int>());
	TEST_ASSERT_EQUAL_STRING("radio", c.events.back().event.c_str());
	TEST_ASSERT_EQUAL_STRING("wake:app", c.events.back().detail.c_str());

	// sleep: back to idle at once
	Json sj(call(c, "POST", "/api/radio", "{\"op\":\"sleep\"}", 61000).body);
	TEST_ASSERT_EQUAL_STRING("none", sj["wake"].as<const char *>());
	TEST_ASSERT_EQUAL_INT(-1, sj["sleepInS"].as<int>());
	TEST_ASSERT_EQUAL_STRING("sleep", c.events.back().detail.c_str());

	// hotspot
	call(c, "POST", "/api/radio", "{\"op\":\"hotspot\",\"min\":5}", 62000);
	TEST_ASSERT_EQUAL_INT((int)WifiTarget::StationAndHotspot, (int)c.radio.output().wifi);
	TEST_ASSERT_EQUAL_STRING("hotspot", c.events.back().detail.c_str());

	ApiResponse bad = call(c, "POST", "/api/radio", "{\"op\":\"nap\"}");
	TEST_ASSERT_EQUAL_INT(400, bad.status);
	TEST_ASSERT_NOT_NULL(std::strstr(bad.body.c_str(), "op"));
	TEST_ASSERT_EQUAL_INT(405, call(c, "PUT", "/api/radio", "{}").status);
}

static void test_radio_client_msg() {
	FakePlatform p;
	Controller c(p);
	c.radio.begin(c.cfg.radio, 0);
	c.radio.sleep(0);
	c.radio.update(0, offline());
	TEST_ASSERT_EQUAL_INT((int)WifiTarget::Off, (int)c.radio.output().wifi);
	Json a = ack(c, "{\"type\":\"radio\",\"op\":\"wake\"}", 1000);
	TEST_ASSERT_TRUE(a["ok"].as<bool>());
	TEST_ASSERT_EQUAL_STRING("radio", a["op"].as<const char *>());
	TEST_ASSERT_EQUAL_INT((int)WifiTarget::Station, (int)c.radio.output().wifi);
	TEST_ASSERT_EQUAL_INT(600, c.radio.output().sleepInS);
	Json b = ack(c, "{\"type\":\"radio\",\"op\":\"wake\",\"min\":500}", 1000);
	TEST_ASSERT_TRUE(b["ok"].as<bool>());
	TEST_ASSERT_EQUAL_INT(7200, c.radio.output().sleepInS); // min clamped to 120
	Json e = ack(c, "{\"type\":\"radio\"}", 1000);
	TEST_ASSERT_FALSE(e["ok"].as<bool>());
}

static void test_radio_activity() {
	FakePlatform p;
	Controller c(p);
	c.radio.begin(c.cfg.radio, 0);
	c.radio.update(0, offline());
	const uint64_t t = 5 * 60000; // 5 min into the 10 min boot window
	c.radio.update(t, offline());
	TEST_ASSERT_EQUAL_INT(300, c.radio.output().sleepInS);
	// health checks and state polls do not count
	call(c, "GET", "/api/info", "", t);
	call(c, "GET", "/api/state", "", t);
	ack(c, "{\"type\":\"hello\"}", t);
	ack(c, "{\"type\":\"subscribe\",\"hz\":0}", t);
	TEST_ASSERT_EQUAL_INT(300, c.radio.refresh(t).sleepInS);
	// any other request restarts the window
	call(c, "GET", "/api/config", "", t);
	TEST_ASSERT_EQUAL_INT(600, c.radio.refresh(t).sleepInS);
	ack(c, "{\"type\":\"identify\"}", t + 60000);
	TEST_ASSERT_EQUAL_INT(600, c.radio.refresh(t + 60000).sleepInS);
	// asleep: activity does not wake Wi-Fi (BLE commands work without it)
	c.radio.sleep(t + 70000);
	c.radio.update(t + 70000, offline());
	ack(c, "{\"type\":\"state\",\"data\":{\"master\":0.5}}", t + 71000);
	TEST_ASSERT_EQUAL_INT((int)WifiTarget::Off, (int)c.radio.refresh(t + 71000).wifi);
}

static void test_change_seq() {
	FakePlatform p;
	Controller c(p);
	uint16_t s = c.changeSeq();
	call(c, "POST", "/api/state", "{\"master\":0.5}");
	TEST_ASSERT_EQUAL_UINT16(s + 1, c.changeSeq());
	c.panel(PanelAction::MasterUp, 2000);
	TEST_ASSERT_EQUAL_UINT16(s + 2, c.changeSeq());
	call(c, "PUT", "/api/config", "{\"name\":\"Reef\"}");
	TEST_ASSERT_EQUAL_UINT16(s + 3, c.changeSeq());
	call(c, "PUT", "/api/scenes", c.scenesJson());
	TEST_ASSERT_EQUAL_UINT16(s + 4, c.changeSeq());
	const uint16_t before = c.changeSeq();
	call(c, "PUT", "/api/schedule", c.scheduleJson());
	TEST_ASSERT_TRUE(c.changeSeq() != before);
	const uint16_t after = c.changeSeq();
	call(c, "GET", "/api/state");
	c.panel(PanelAction::Identify, 3000);
	c.tick(4000);
	TEST_ASSERT_EQUAL_UINT16(after, c.changeSeq()); // reads, identify and ticks are not changes
}

static void test_panel_radio_actions() {
	FakePlatform p;
	Controller c(p);
	c.cfg.radio.mode = RadioMode::Off;
	c.radio.begin(c.cfg.radio, 0);
	c.radio.sleep(0);
	c.radio.update(0, offline());
	TEST_ASSERT_FALSE(c.radio.output().ble);
	c.events.clear();
	c.panel(PanelAction::RadioWake, 1000);
	TEST_ASSERT_TRUE(c.radio.output().ble);
	TEST_ASSERT_EQUAL_INT((int)WifiTarget::Station, (int)c.radio.output().wifi);
	TEST_ASSERT_EQUAL_STRING("panel", toString(c.radio.output().wake));
	TEST_ASSERT_EQUAL_STRING("wake:panel", c.events.front().detail.c_str());
	TEST_ASSERT_EQUAL_STRING("radio-wake", c.events.back().detail.c_str());
	c.panel(PanelAction::HotspotOpen, 2000);
	TEST_ASSERT_EQUAL_INT((int)WifiTarget::StationAndHotspot, (int)c.radio.output().wifi);
	TEST_ASSERT_EQUAL_UINT16(0, c.changeSeq()); // radio gestures do not change the light state
}

static void test_config_radio() {
	FakePlatform p;
	Controller c(p);
	ApiResponse r = call(c, "PUT", "/api/config", "{\"radio\":{\"mode\":\"wifi\",\"awakeMin\":5}}");
	TEST_ASSERT_EQUAL_INT(200, r.status);
	Json j(r.body);
	TEST_ASSERT_EQUAL_STRING("wifi", j["radio"]["mode"].as<const char *>());
	TEST_ASSERT_EQUAL_INT(5, j["radio"]["awakeMin"].as<int>());
	TEST_ASSERT_EQUAL_INT(24, j["radio"]["syncH"].as<int>());
	TEST_ASSERT_TRUE(c.radio.config().mode == RadioMode::Wifi);
	TEST_ASSERT_EQUAL_INT(5, c.radio.config().awakeMin);
	ApiResponse bad = call(c, "PUT", "/api/config", "{\"radio\":{\"network\":\"shared\"}}");
	TEST_ASSERT_EQUAL_INT(400, bad.status);
	TEST_ASSERT_NOT_NULL(std::strstr(bad.body.c_str(), "radio.sharedPass"));
	TEST_ASSERT_TRUE(c.cfg.radio.network == NetworkMode::Home); // unchanged
}

static void test_compact_state_without_tod() {
	FakePlatform p;
	Controller c(p);
	// compact state without tod (change detection)
	TEST_ASSERT_NULL(std::strstr(c.compactStateJson(false).c_str(), "tod"));
	TEST_ASSERT_NOT_NULL(std::strstr(c.compactStateJson().c_str(), "\"tod\""));
}

// ---------------------------------------------------------------- driver rev F
static DriveReading driveReading(float vin) {
	DriveReading r;
	r.regOk = r.inOk = r.outOk = true;
	r.vin = vin;
	r.iin = 2;
	r.pin = vin * 2;
	r.vout = 12;
	r.iout = 2.4f;
	r.pout = 28.8f;
	return r;
}

static void test_regulated_module() {
	FakePlatform p;
	Controller c(p);
	c.engine.state.effectsEnabled = false;
	c.setModule(0, true, true, 30);
	settle(c, 200, 0);
	const std::vector<uint16_t> fixed = c.pwm();
	TEST_ASSERT_TRUE(fixed[3] > 0);

	// detected as rev F: rail off until the first drive update -> module 0 channels stay dark
	c.setModuleRegulated(0, true);
	c.frame(5000, 20, 5);
	for (int ch = 0; ch < 16; ch++) TEST_ASSERT_EQUAL_UINT16(0, c.pwm()[ch]);
	{
		Json st(c.stateJson());
		TEST_ASSERT_EQUAL_STRING("regulated", st["modules"][0]["kind"].as<const char *>());
		TEST_ASSERT_EQUAL_STRING("off", st["modules"][0]["power"]["status"].as<const char *>());
	}

	// first update: enable at 12 V -> the same PWM as the fixed 12 V supply
	DriveCommand cmd = c.driveUpdate(0, driveReading(15), 5000);
	TEST_ASSERT_TRUE(cmd.setEnable && cmd.enable);
	c.driveUpdate(0, driveReading(15), 5100);
	c.frame(5120, 20, 5.1);
	for (size_t i = 0; i < fixed.size(); i++) TEST_ASSERT_UINT16_WITHIN(1, fixed[i], c.pwm()[i]);
	{
		Json st(c.stateJson());
		JsonVariantConst pw = st["modules"][0]["power"];
		expectNear(15, pw["vin"].as<double>(), 1e-6, "vin");
		expectNear(0.96, pw["eff"].as<double>(), 1e-3, "eff");
		TEST_ASSERT_EQUAL_STRING("ok", pw["status"].as<const char *>());
		Json info(c.infoJson());
		TEST_ASSERT_EQUAL_STRING("regulated", info["modules"][0]["kind"].as<const char *>());
	}

	// under-voltage: fault event, outputs off
	c.events.clear();
	c.driveUpdate(0, driveReading(8), 6000);
	c.frame(6020, 20, 6);
	for (int ch = 0; ch < 16; ch++) TEST_ASSERT_EQUAL_UINT16(0, c.pwm()[ch]);
	TEST_ASSERT_FALSE(c.events.empty());
	TEST_ASSERT_EQUAL_STRING("drive", c.events.back().event.c_str());
	TEST_ASSERT_TRUE(c.events.back().detail.find("uv") != std::string::npos);
	TEST_ASSERT_EQUAL_STRING("uv", Json(c.stateJson())["modules"][0]["power"]["fault"].as<const char *>());

	// removed: back to a plain module slot
	c.setModule(0, false, false, 0);
	TEST_ASSERT_FALSE(c.modules[0].regulated);
}

static void test_drive_config_put_and_manual_voltage() {
	FakePlatform p;
	Controller c(p);
	c.engine.state.effectsEnabled = false;
	c.setModule(0, true, true, 30);
	c.setModuleRegulated(0, true);
	const ApiResponse r = call(c, "PUT", "/api/config", "{\"drive\":{\"mode\":\"manual\",\"setV\":13.0}}");
	TEST_ASSERT_EQUAL_INT(200, r.status);
	TEST_ASSERT_TRUE(c.cfg.drive.mode == DriveMode::Manual);
	DriveReading rd = driveReading(15);
	float last = 0;
	for (int i = 0; i < 15; i++) {
		DriveCommand cmd = c.driveUpdate(0, rd, 1000 + i * 100);
		if (cmd.setRef) last = cmd.refV;
	}
	TEST_ASSERT_EQUAL_FLOAT(13.0f, last);
	TEST_ASSERT_EQUAL_FLOAT(13.0f, c.modules[0].power.actV);
	// non-regulated index: no command
	DriveCommand none = c.driveUpdate(1, rd, 5000);
	TEST_ASSERT_FALSE(none.setEnable || none.setRef || none.setLimit);
	Json cfg(c.configJson());
	TEST_ASSERT_EQUAL_STRING("manual", cfg["drive"]["mode"].as<const char *>());
}

int main(int, char **) {
	UNITY_BEGIN();
	RUN_TEST(test_get_info);
	RUN_TEST(test_regulated_module);
	RUN_TEST(test_drive_config_put_and_manual_voltage);
	RUN_TEST(test_get_state_shape);
	RUN_TEST(test_404_405);
	RUN_TEST(test_state_invalid_json);
	RUN_TEST(test_state_patch_and_save_due);
	RUN_TEST(test_put_schedule);
	RUN_TEST(test_put_schedule_too_many_keys);
	RUN_TEST(test_put_config);
	RUN_TEST(test_post_time);
	RUN_TEST(test_post_wifi_identify_reboot);
	RUN_TEST(test_body_too_large);
	RUN_TEST(test_get_config_and_time);
	RUN_TEST(test_msg_hello_and_state);
	RUN_TEST(test_msg_subscribe);
	RUN_TEST(test_msg_errors);
	RUN_TEST(test_msg_chunked_put);
	RUN_TEST(test_msg_chunk_out_of_sequence);
	RUN_TEST(test_panel_power);
	RUN_TEST(test_panel_mode_cycle);
	RUN_TEST(test_scene_patch_and_last_change);
	RUN_TEST(test_schedule_put_switches_to_schedule);
	RUN_TEST(test_scenes_api);
	RUN_TEST(test_scene_index_persisted);
	RUN_TEST(test_panel_effects_level);
	RUN_TEST(test_panel_master_and_effects);
	RUN_TEST(test_panel_wifi_reset_and_none);
	RUN_TEST(test_event_queue_capped);
	RUN_TEST(test_identify_blink);
	RUN_TEST(test_identify_skips_disabled_strips);
	RUN_TEST(test_invalid_time_uses_noon);
	RUN_TEST(test_update_clock);
	RUN_TEST(test_modules_and_thermal);
	RUN_TEST(test_compact_state_default);
	RUN_TEST(test_compact_state_16_rgbww);
	RUN_TEST(test_load_and_persist);
	RUN_TEST(test_radio_route_and_info);
	RUN_TEST(test_radio_client_msg);
	RUN_TEST(test_radio_activity);
	RUN_TEST(test_change_seq);
	RUN_TEST(test_panel_radio_actions);
	RUN_TEST(test_config_radio);
	RUN_TEST(test_compact_state_without_tod);
	return UNITY_END();
}
