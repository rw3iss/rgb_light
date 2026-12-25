#include "controller.h"

#include <algorithm>
#include <cstdio>
#include <cstring>

namespace aq {

std::string toJson(const JsonDocument &doc) {
	std::string s;
	serializeJson(doc, s);
	return s;
}

namespace {

StaticStrip staticStrip(int strip, double r, double g, double b, double w, double i) {
	StaticStrip s;
	s.strip = strip;
	s.c = makeColor(r, g, b, w, 0);
	s.i = (float)i;
	return s;
}

EffectParams sceneEffect(EffectType type, double level, double hueVar, double outerP, double innerP, uint32_t seed) {
	EffectParams e;
	e.type = type;
	e.level = level;
	e.hueVar = hueVar;
	e.outerPeriodS = outerP;
	e.innerPeriodS = innerP;
	e.seed = seed;
	return e;
}

} // namespace

std::vector<Scene> defaultScenes() {
	// strips of defaultConfig(): 0 white, 1 RGB, 2 + 3 RGBW
	Scene daylight{"Daylight",
	               {staticStrip(0, 0, 0, 0, 1, 1), staticStrip(1, 1, 0.95, 0.85, 0, 1),
	                staticStrip(2, 0.3, 0.5, 1, 1, 1), staticStrip(3, 0.3, 0.5, 1, 1, 1)},
	               sceneEffect(EffectType::Caustics, 0.4, 0.2, 45, 3, 7)};
	Scene actinic{"Actinic",
	              {staticStrip(0, 0, 0, 0, 0, 0), staticStrip(1, 0.1, 0.2, 1, 0, 0.8),
	               staticStrip(2, 0.05, 0.15, 1, 0.1, 0.9), staticStrip(3, 0.05, 0.15, 1, 0.1, 0.9)},
	              sceneEffect(EffectType::Shimmer, 0.3, 0.1, 60, 5, 5)};
	Scene sunset{"Sunset",
	             {staticStrip(0, 0, 0, 0, 0.3, 0.5), staticStrip(1, 1, 0.4, 0.1, 0, 0.7),
	              staticStrip(2, 1, 0.35, 0.15, 0.1, 0.6), staticStrip(3, 1, 0.35, 0.15, 0.1, 0.6)},
	             EffectParams{}};
	Scene moonlight{"Moonlight",
	                {staticStrip(0, 0, 0, 0, 0, 0), staticStrip(1, 0, 0.03, 0.25, 0, 0.3),
	                 staticStrip(2, 0, 0.02, 0.2, 0, 0.25), staticStrip(3, 0, 0.02, 0.2, 0, 0.25)},
	                sceneEffect(EffectType::Shimmer, 0.3, 0.1, 90, 6, 3)};
	return {daylight, actinic, sunset, moonlight};
}

Controller::Controller(Platform &platform)
    : cfg(defaultConfig()), schedule(defaultSchedule()), engine(&cfg, &schedule), scenes(defaultScenes()),
      platform_(platform) {
	for (int i = 0; i < MAX_MODULES; i++) modules[i].index = i;
	time.tz = cfg.tz;
	out_.pwm.assign(MAX_CHANNELS, 0);
}

// ---------------------------------------------------------------- persistence
bool Controller::loadConfig(const char *json, size_t len) {
	if (!json || len == 0) return false;
	JsonDocument doc;
	if (deserializeJson(doc, json, len)) return false;
	DeviceConfig c = defaultConfig();
	ParseError err;
	if (!readConfig(doc.as<JsonVariantConst>(), c, err)) return false;
	cfg = c;
	time.tz = cfg.tz;
	radio.setConfig(cfg.radio, 0);
	tickPending_ = true;
	return true;
}

bool Controller::loadSchedule(const char *json, size_t len) {
	if (!json || len == 0) return false;
	JsonDocument doc;
	if (deserializeJson(doc, json, len)) return false;
	Schedule s;
	ParseError err;
	if (!readSchedule(doc.as<JsonVariantConst>(), s, err)) return false;
	schedule = s;
	tickPending_ = true;
	return true;
}

bool Controller::loadState(const char *json, size_t len) {
	if (!json || len == 0) return false;
	JsonDocument doc;
	if (deserializeJson(doc, json, len)) return false;
	StatePatch p;
	int scene = -1;
	if (!readPersistedState(doc.as<JsonVariantConst>(), p, &scene)) return false;
	engine.patch(p, 0);
	sceneIndex = engine.state.mode == Mode::Static && scene < (int)scenes.size() ? scene : -1;
	tickPending_ = true;
	return true;
}

bool Controller::loadScenes(const char *json, size_t len) {
	if (!json || len == 0) return false;
	JsonDocument doc;
	if (deserializeJson(doc, json, len)) return false;
	std::vector<Scene> s;
	ParseError err;
	if (!readScenes(doc.as<JsonVariantConst>(), s, err)) return false;
	scenes = s;
	return true;
}

std::string Controller::scenesJson() const {
	JsonDocument doc;
	writeScenes(doc.to<JsonArray>(), scenes);
	return toJson(doc);
}

std::string Controller::configJson() const {
	JsonDocument doc;
	writeConfig(doc.to<JsonObject>(), cfg);
	return toJson(doc);
}

std::string Controller::scheduleJson() const {
	JsonDocument doc;
	writeSchedule(doc.to<JsonObject>(), schedule);
	return toJson(doc);
}

std::string Controller::persistedStateJson() const {
	JsonDocument doc;
	writePersistedState(doc.to<JsonObject>(), engine.state, sceneIndex);
	return toJson(doc);
}

// ---------------------------------------------------------------- helpers
ApiResponse Controller::error(int status, const std::string &msg) const {
	JsonDocument doc;
	doc["error"] = msg;
	return {status, toJson(doc)};
}

ApiResponse Controller::ok() const { return {200, "{\"ok\":true}"}; }

void Controller::pushEvent(const char *event, const std::string &detail) {
	if (events.size() >= MAX_EVENTS) events.pop_front();
	events.push_back({event, detail});
}

void Controller::markStateChanged(uint64_t nowMs) {
	stateDirty = true;
	stateChangedMs = nowMs;
}

std::string Controller::checkPatch(const StatePatch &p) const {
	if (p.hasScene && (p.scene < 0 || p.scene >= (int)scenes.size()))
		return "scene: no scene " + std::to_string(p.scene) + " (" + std::to_string(scenes.size()) + " stored)";
	return "";
}

void Controller::selectScene(int index, uint64_t nowMs) {
	const Scene &sc = scenes[index];
	StatePatch p;
	p.hasStatic = true;
	p.statics = sc.strips;
	p.hasStaticEffect = true;
	p.staticEffect = sc.effect;
	p.hasMode = true;
	p.mode = Mode::Static;
	engine.state.statics.clear(); // a scene replaces all static strips
	engine.patch(p, (double)nowMs);
	sceneIndex = index;
}

void Controller::applyPatch(const StatePatch &p, uint64_t nowMs, ChangeSource src) {
	StatePatch rest = p;
	if (p.hasScene && p.scene >= 0 && p.scene < (int)scenes.size()) selectScene(p.scene, nowMs);
	rest.hasScene = false;
	if (rest.hasStatic || rest.hasStaticEffect) sceneIndex = -1; // custom static colors
	engine.patch(rest, (double)nowMs);
	if (engine.state.mode != Mode::Static) sceneIndex = -1;
	lastChange = src;
	bumpChange();
	markStateChanged(nowMs);
	tickPending_ = true;
}

void Controller::setTimeFromApi(int64_t epoch, bool hasTz, const std::string &tz) {
	if (hasTz && tz != cfg.tz) {
		cfg.tz = tz;
		configDirty = true;
		ntpDirty = true;
		platform_.applyTimezone(tz);
	}
	platform_.setClock(epoch);
	updateClock(epoch, true, TimeSource::Api);
	tickPending_ = true;
}

std::string Controller::timeJson() const {
	JsonDocument doc;
	writeTimeInfo(doc.to<JsonObject>(), time);
	return toJson(doc);
}

// ---------------------------------------------------------------- API
ApiResponse Controller::putConfig(JsonVariantConst body, uint64_t nowMs) {
	DeviceConfig c = cfg;
	ParseError err;
	if (!readConfig(body, c, err)) return error(400, err.message);
	if (c.pwmHz != cfg.pwmHz || c.i2cHz != cfg.i2cHz) hardwareDirty = true;
	if (c.tz != cfg.tz || c.ntpServer != cfg.ntpServer) ntpDirty = true;
	const bool tzChanged = c.tz != cfg.tz;
	cfg = c;
	time.tz = cfg.tz;
	if (tzChanged) platform_.applyTimezone(cfg.tz);
	radio.setConfig(cfg.radio, nowMs);
	bumpChange();
	configDirty = true;
	tickPending_ = true;
	pushEvent("config", "updated");
	return {200, configJson()};
}

ApiResponse Controller::putScenes(JsonVariantConst body, uint64_t nowMs) {
	std::vector<Scene> s;
	ParseError err;
	if (!readScenes(body, s, err)) return error(400, err.message);
	scenes = s;
	scenesDirty = true;
	lastChange = ChangeSource::App;
	bumpChange();
	if (sceneIndex >= (int)scenes.size()) sceneIndex = -1;
	else if (sceneIndex >= 0 && engine.state.mode == Mode::Static) selectScene(sceneIndex, nowMs); // show the edit
	markStateChanged(nowMs);
	tickPending_ = true;
	pushEvent("config", "scenes");
	return ok();
}

ApiResponse Controller::putSchedule(JsonDocument &body, uint64_t nowMs) {
	Schedule s;
	ParseError err;
	if (!readSchedule(body.as<JsonVariantConst>(), s, err)) return error(400, err.message);
	body.clear(); // release the request document before building the stored form (RAM peak)
	body.shrinkToFit();
	schedule = std::move(s);
	scheduleDirty = true;
	// publishing a schedule switches to schedule mode (latest action wins)
	StatePatch p;
	p.hasMode = true;
	p.mode = Mode::Schedule;
	applyPatch(p, nowMs, ChangeSource::App);
	tickPending_ = true;
	pushEvent("schedule", schedule.name);
	JsonDocument stored;
	writeSchedule(stored.to<JsonObject>(), schedule);
	JsonDocument doc;
	doc["ok"] = true;
	doc["bytes"] = measureJson(stored);
	return {200, toJson(doc)};
}

ApiResponse Controller::handle(const std::string &method, const std::string &path, const char *body, size_t len,
                               uint64_t nowMs) {
	const bool get = method == "GET";
	const bool post = method == "POST";
	const bool put = method == "PUT";

	struct Route {
		const char *path;
		bool get, post, put, needsBody;
	};
	static const Route routes[] = {
	    {"/api/info", true, false, false, false},     {"/api/state", true, true, false, true},
	    {"/api/config", true, false, true, true},     {"/api/schedule", true, false, true, true},
	    {"/api/time", true, true, false, true},       {"/api/wifi", false, true, false, true},
	    {"/api/identify", false, true, false, false}, {"/api/reboot", false, true, false, false},
	    {"/api/scenes", true, false, true, true},     {"/api/radio", true, true, false, true},
	};
	const Route *route = nullptr;
	for (const Route &r : routes)
		if (path == r.path) route = &r;
	if (!route) return error(404, "not found");
	if (!((get && route->get) || (post && route->post) || (put && route->put))) return error(405, "method not allowed");
	// interactive request: keeps Wi-Fi awake (health checks and state polls do not)
	if (!(get && (path == "/api/info" || path == "/api/state"))) radio.activity(nowMs);

	if (get) {
		if (path == "/api/info") return {200, infoJson()};
		if (path == "/api/state") return {200, stateJson()};
		if (path == "/api/config") return {200, configJson()};
		if (path == "/api/schedule") return {200, scheduleJson()};
		if (path == "/api/scenes") return {200, scenesJson()};
		if (path == "/api/radio") return {200, radioJson()};
		return {200, timeJson()};
	}

	if (path == "/api/identify") {
		identifyRunning_ = true;
		identifyStartMs_ = nowMs;
		return ok();
	}
	if (path == "/api/reboot") {
		platform_.requestReboot();
		return ok();
	}

	if (len > MAX_BODY_BYTES) return error(413, "body too large (max 32768 bytes)");
	if (!body || len == 0) return error(400, "missing JSON body");
	JsonDocument doc;
	DeserializationError de = deserializeJson(doc, body, len);
	if (de) return error(400, std::string("invalid JSON: ") + de.c_str());
	JsonVariantConst v = doc.as<JsonVariantConst>();

	if (path == "/api/config") return putConfig(v, nowMs);
	if (path == "/api/schedule") return putSchedule(doc, nowMs);
	if (path == "/api/scenes") return putScenes(v, nowMs);
	ParseError err;
	if (path == "/api/radio") {
		RadioRequest req;
		if (!readRadioRequest(v, req, err)) return error(400, err.message);
		radioRequest(req, nowMs);
		return {200, radioJson()};
	}
	if (path == "/api/state") {
		StatePatch p;
		if (!readStatePatch(v, p, err)) return error(400, err.message);
		const std::string bad = checkPatch(p);
		if (!bad.empty()) return error(400, bad);
		applyPatch(p, nowMs, ChangeSource::App);
		return {200, stateJson()};
	}
	if (path == "/api/time") {
		int64_t epoch = 0;
		bool hasTz = false;
		std::string tz;
		if (!readTimeSet(v, epoch, hasTz, tz, err)) return error(400, err.message);
		setTimeFromApi(epoch, hasTz, tz);
		return {200, timeJson()};
	}
	// /api/wifi
	std::string ssid, pass;
	if (!readWifiSet(v, ssid, pass, err)) return error(400, err.message);
	platform_.setWifi(ssid, pass);
	return ok();
}

std::string Controller::handleClientMsg(const char *json, size_t len, uint64_t nowMs, int *subscribeHz,
                                        bool *subscribeAwake) {
	JsonDocument ack;
	ack["type"] = "ack";
	auto finish = [&](bool okFlag, const std::string &err) {
		ack["ok"] = okFlag;
		if (!okFlag) ack["error"] = err;
		return toJson(ack);
	};
	if (len > MAX_BODY_BYTES) {
		ack["op"] = "unknown";
		return finish(false, "message too large");
	}
	JsonDocument doc;
	DeserializationError de = deserializeJson(doc, json, len);
	if (de || !doc.is<JsonObject>() || !doc["type"].is<const char *>()) {
		ack["op"] = "unknown";
		return finish(false, de ? std::string("invalid JSON: ") + de.c_str() : "expected {\"type\": ...}");
	}
	const std::string type = doc["type"].as<const char *>();
	ack["op"] = type;
	JsonVariantConst data = doc["data"];
	ParseError err;

	if (type == "hello") return finish(true, "");
	if (type != "subscribe") radio.activity(nowMs); // interactive command: keeps Wi-Fi awake
	if (type == "state") {
		StatePatch p;
		if (!readStatePatch(data, p, err)) return finish(false, err.message);
		const std::string bad = checkPatch(p);
		if (!bad.empty()) return finish(false, bad);
		applyPatch(p, nowMs, ChangeSource::App);
		return finish(true, "");
	}
	if (type == "time") {
		int64_t epoch = 0;
		bool hasTz = false;
		std::string tz;
		if (!readTimeSet(data, epoch, hasTz, tz, err)) return finish(false, err.message);
		setTimeFromApi(epoch, hasTz, tz);
		return finish(true, "");
	}
	if (type == "identify") {
		identifyRunning_ = true;
		identifyStartMs_ = nowMs;
		return finish(true, "");
	}
	if (type == "subscribe") {
		JsonVariantConst hz = doc["hz"];
		if (!hz.is<double>() || hz.is<bool>()) return finish(false, "hz: expected a number 0..20");
		JsonVariantConst awake = doc["awake"];
		if (!awake.isNull() && !awake.is<bool>()) return finish(false, "awake: expected a boolean");
		const int v = (int)std::lround(std::min(20.0, std::max(0.0, hz.as<double>())));
		if (subscribeHz) *subscribeHz = v;
		if (subscribeAwake) *subscribeAwake = awake.is<bool>() && awake.as<bool>();
		return finish(true, "");
	}
	if (type == "radio") {
		RadioRequest req;
		if (!readRadioRequest(doc.as<JsonVariantConst>(), req, err)) return finish(false, err.message);
		radioRequest(req, nowMs);
		return finish(true, "");
	}
	if (type == "wifi") {
		std::string ssid, pass;
		if (!readWifiSet(data, ssid, pass, err)) return finish(false, err.message);
		platform_.setWifi(ssid, pass);
		return finish(true, "");
	}
	if (type == "put") {
		static const char *const allowed[] = {"/api/schedule", "/api/config", "/api/scenes",
		                                      "/api/state",    "/api/time",   "/api/wifi"};
		if (!doc["path"].is<const char *>() || !doc["seq"].is<int>() || !doc["chunk"].is<const char *>())
			return finish(false, "put: expected path, seq, chunk");
		const std::string path = doc["path"].as<const char *>();
		const int seq = doc["seq"].as<int>();
		const bool last = doc["last"].is<bool>() && doc["last"].as<bool>();
		const char *chunk = doc["chunk"].as<const char *>();
		bool known = false;
		for (const char *a : allowed) known = known || path == a;
		if (!known) return finish(false, "put: unsupported path");
		if (seq == 0) {
			upload_ = ChunkUpload{};
			upload_.path = path;
			upload_.active = true;
		} else if (!upload_.active || upload_.path != path || seq != upload_.nextSeq) {
			upload_ = ChunkUpload{};
			return finish(false, "put: chunk out of sequence");
		}
		upload_.body += chunk;
		upload_.nextSeq = seq + 1;
		if (upload_.body.size() > MAX_BODY_BYTES) {
			upload_ = ChunkUpload{};
			return finish(false, "put: body too large");
		}
		if (!last) return finish(true, "");
		const std::string method =
		    (path == "/api/schedule" || path == "/api/config" || path == "/api/scenes") ? "PUT" : "POST";
		const std::string body = std::move(upload_.body);
		upload_ = ChunkUpload{};
		ApiResponse r = handle(method, path, body.data(), body.size(), nowMs);
		if (r.status < 300) return finish(true, "");
		JsonDocument e;
		std::string msg = "error";
		if (!deserializeJson(e, r.body) && e["error"].is<const char *>()) msg = e["error"].as<const char *>();
		return finish(false, msg);
	}
	return finish(false, "unknown message type");
}

void Controller::panel(PanelAction action, uint64_t nowMs) {
	const EngineState &st = engine.state;
	StatePatch p;
	auto master = [&](double delta) {
		p.hasMaster = true;
		p.master = std::round((st.master + delta) * 100) / 100;
	};
	switch (action) {
	case PanelAction::PowerToggle:
		p.hasPower = true;
		p.power = !st.power;
		if (p.power && st.mode == Mode::Off) {
			p.hasMode = true;
			p.mode = Mode::Schedule;
		}
		break;
	case PanelAction::AllOff:
		p.hasPower = true;
		p.power = false;
		p.hasMode = true;
		p.mode = Mode::Off;
		break;
	case PanelAction::ModeCycle:
		// Schedule -> Scene 1..N -> Schedule; off / custom static -> Schedule
		if (!st.power) {
			p.hasPower = true;
			p.power = true;
		}
		if (st.mode == Mode::Static && sceneIndex >= 0 && sceneIndex + 1 < (int)scenes.size()) {
			p.hasScene = true;
			p.scene = sceneIndex + 1;
		} else if ((st.mode == Mode::Schedule || st.mode == Mode::Preview) && !scenes.empty()) {
			p.hasScene = true;
			p.scene = 0;
		} else {
			p.hasMode = true;
			p.mode = Mode::Schedule;
		}
		break;
	case PanelAction::EffectsToggle:
		p.hasEffectsEnabled = true;
		p.effectsEnabled = !st.effectsEnabled;
		break;
	case PanelAction::MasterUp: master(0.10); break;
	case PanelAction::MasterDown: master(-0.10); break;
	case PanelAction::MasterUpFine: master(0.02); break;
	case PanelAction::MasterDownFine: master(-0.02); break;
	case PanelAction::EffectsUp:
	case PanelAction::EffectsDown:
		p.hasEffectsLevel = true;
		p.effectsLevel =
		    std::round((st.effectsLevel + (action == PanelAction::EffectsUp ? 0.1 : -0.1)) * 100) / 100;
		break;
	case PanelAction::Identify:
		identifyRunning_ = true;
		identifyStartMs_ = nowMs;
		break;
	case PanelAction::WifiReset:
		platform_.forgetWifi();
		radio.hotspot(nowMs, 0, WakeReason::Panel); // setup AP
		break;
	case PanelAction::RadioWake:
		radio.wake(nowMs, 0, WakeReason::Panel, true);
		radio.refresh(nowMs);
		pushEvent("radio", "wake:panel");
		break;
	case PanelAction::HotspotOpen:
		radio.hotspot(nowMs, 0, WakeReason::Panel);
		radio.refresh(nowMs);
		pushEvent("radio", "hotspot");
		break;
	case PanelAction::None: return;
	}
	if (p.hasPower || p.hasMode || p.hasMaster || p.hasEffectsEnabled || p.hasEffectsLevel || p.hasScene)
		applyPatch(p, nowMs, ChangeSource::Panel);
	pushEvent("button", toString(action));
}

// ---------------------------------------------------------------- JSON views
void Controller::buildState(JsonObject o) const {
	const EngineState &st = engine.state;
	o["power"] = st.power;
	o["mode"] = toString(st.mode);
	o["master"] = r4(st.master);
	o["effectsEnabled"] = st.effectsEnabled;
	o["effectsLevel"] = r4(st.effectsLevel);
	JsonArray statics = o["static"].to<JsonArray>();
	for (const StaticStrip &s : st.statics) {
		JsonObject so = statics.add<JsonObject>();
		so["strip"] = s.strip;
		writeColor(so["c"].to<JsonObject>(), s.c);
		so["i"] = r4(s.i);
	}
	writeEffect(o["staticEffect"].to<JsonObject>(), st.staticEffect);
	if (st.hasPreview) {
		JsonObject pv = o["preview"].to<JsonObject>();
		pv["tod"] = r4(st.preview.req.tod);
		pv["speed"] = r4(st.preview.req.speed);
		pv["timeoutS"] = r4(st.preview.req.timeoutS);
		pv["simTod"] = std::round(st.preview.simTod * 10) / 10;
	} else {
		o["preview"] = nullptr;
	}
	writeTimeInfo(o["time"].to<JsonObject>(), time);
	JsonArray strips = o["strips"].to<JsonArray>();
	for (size_t i = 0; i < cfg.strips.size(); i++) {
		const StripConfig &s = cfg.strips[i];
		JsonObject so = strips.add<JsonObject>();
		so["id"] = s.id;
		writeColor(so["current"].to<JsonObject>(), engine.rendered[s.id]);
		writeColor(so["target"].to<JsonObject>(), engine.targets[s.id]);
		JsonArray duty = so["duty"].to<JsonArray>();
		if (i < out_.duties.size())
			for (double d : out_.duties[i]) duty.add(r4(d));
	}
	JsonArray mods = o["modules"].to<JsonArray>();
	for (const ModuleInfo &m : modules) writeModule(mods.add<JsonObject>(), m);
	o["powerW"] = std::round(out_.powerW * 100) / 100;
	o["limitScale"] = r4(out_.limitScale);
	o["scheduleName"] = schedule.name;
	o["sceneIndex"] = sceneIndex;
	o["lastChange"] = toString(lastChange);
	if (net.hasRssi) o["rssi"] = net.rssi;
	else o["rssi"] = nullptr;
	o["uptimeS"] = uptimeS;
}

void Controller::buildInfo(JsonObject o) const {
	o["id"] = net.id;
	o["name"] = cfg.name;
	o["model"] = "aqualight-brain";
	o["fw"] = AQUALIGHT_FW_VERSION;
	o["hw"] = AQUALIGHT_HW_VERSION;
	o["protocol"] = PROTOCOL_VERSION;
	o["mac"] = net.mac;
	o["ip"] = net.ip;
	o["host"] = net.host;
	o["channels"] = CHANNELS_PER_MODULE * moduleCount();
	JsonArray mods = o["modules"].to<JsonArray>();
	for (const ModuleInfo &m : modules) writeModule(mods.add<JsonObject>(), m);
	o["ble"] = net.ble;
	o["uptimeS"] = uptimeS;
	writeRadioStatus(o["radio"].to<JsonObject>(), radioStatus());
}

RadioStatus Controller::radioStatus() const {
	const RadioOutput &out = radio.output();
	RadioStatus s;
	s.mode = cfg.radio.mode;
	s.network = cfg.radio.network;
	s.wifi = net.wifi;
	s.ble = out.ble;
	s.bleClients = net.bleClients;
	s.sleepInS = out.sleepInS;
	s.wake = out.wake;
	s.apClients = (net.wifi == WifiState::Hotspot || net.wifi == WifiState::Host) ? net.apClients : 0;
	return s;
}

std::string Controller::radioJson() const {
	JsonDocument doc;
	writeRadioStatus(doc.to<JsonObject>(), radioStatus());
	return toJson(doc);
}

void Controller::radioRequest(const RadioRequest &req, uint64_t nowMs, WakeReason reason) {
	switch (req.op) {
	case RadioOp::Wake:
		radio.wake(nowMs, req.min, reason);
		pushEvent("radio", std::string("wake:") + toString(reason));
		break;
	case RadioOp::Hotspot:
		radio.hotspot(nowMs, req.min, reason);
		pushEvent("radio", "hotspot");
		break;
	case RadioOp::Sleep:
		radio.sleep(nowMs);
		pushEvent("radio", "sleep");
		break;
	}
	radio.refresh(nowMs);
}

std::string Controller::stateJson() const {
	JsonDocument doc;
	buildState(doc.to<JsonObject>());
	return toJson(doc);
}

std::string Controller::infoJson() const {
	JsonDocument doc;
	buildInfo(doc.to<JsonObject>());
	return toJson(doc);
}

std::string Controller::compactStateJson(bool includeTod) const {
	const EngineState &st = engine.state;
	const double tod = engine.activeTod(time.valid ? time.tod : FALLBACK_TOD);
	for (double scale : {1000.0, 100.0}) {
		JsonDocument doc;
		doc["p"] = st.power ? 1 : 0;
		doc["m"] = toString(st.mode);
		doc["b"] = std::round(st.master * 100) / 100;
		doc["e"] = st.effectsEnabled ? 1 : 0;
		if (includeTod) doc["tod"] = (int32_t)tod;
		JsonArray c = doc["c"].to<JsonArray>();
		for (const StripConfig &s : cfg.strips) {
			const Color &col = engine.rendered[s.id];
			JsonArray a = c.add<JsonArray>();
			for (float v : {col.r, col.g, col.b, col.w, col.ww}) a.add(std::round(v * scale) / scale);
		}
		std::string out = toJson(doc);
		if (out.size() <= 500 || scale == 100.0) return out;
	}
	return "{}";
}

// ---------------------------------------------------------------- runtime
void Controller::updateClock(int64_t epochUtc, bool valid, TimeSource source) {
	time.epoch = epochUtc;
	time.valid = valid;
	time.source = valid ? source : TimeSource::None;
	time.tz = cfg.tz;
	time.tod = platform_.localTod(epochUtc);
}

void Controller::tick(uint64_t nowMs) {
	engine.tick(time.valid ? (double)time.tod : (double)FALLBACK_TOD, (double)nowMs);
	tickPending_ = false;
}

bool Controller::identifyActive(uint64_t nowMs) const {
	return identifyRunning_ && nowMs - identifyStartMs_ < 2ull * IDENTIFY_BLINK_MS * IDENTIFY_BLINKS;
}

void Controller::frame(uint64_t nowMs, double dtMs, double tSec) {
	engine.frame(dtMs, tSec);
	const double tMax = maxTempC();
	double moduleV[MAX_MODULES];
	bool anyRegulated = false;
	for (int i = 0; i < MAX_MODULES; i++) {
		const bool reg = modules[i].present && modules[i].regulated;
		moduleV[i] = reg ? drives[i].stripV() : NAN;
		anyRegulated = anyRegulated || reg;
	}
	engine.outputs(tMax, MAX_CHANNELS, out_, anyRegulated ? moduleV : nullptr, anyRegulated ? MAX_MODULES : 0);

	const bool thermal = !std::isnan(tMax) && tMax > cfg.thermalDerateC;
	if (thermal != thermalLimited_) {
		thermalLimited_ = thermal;
		char buf[64];
		std::snprintf(buf, sizeof buf, thermal ? "derating at %.1f C (scale %.2f)" : "normal at %.1f C", tMax,
		              out_.limitScale);
		pushEvent("thermal", buf);
	}

	if (identifyRunning_) {
		if (!identifyActive(nowMs)) {
			identifyRunning_ = false;
		} else {
			const bool on = ((nowMs - identifyStartMs_) / IDENTIFY_BLINK_MS) % 2 == 0;
			for (const StripConfig &s : cfg.strips) {
				if (!s.enabled) continue;
				for (int ch : s.channels)
					if (ch >= 0 && ch < MAX_CHANNELS) out_.pwm[ch] = on ? 2048 : 0;
			}
		}
	}

	// rev F: a regulated module with its strip rail off (boot, fault) keeps all channels off
	for (int i = 0; i < MAX_MODULES; i++) {
		if (!modules[i].present || !modules[i].regulated || drives[i].enabled()) continue;
		for (int ch = i * 16; ch < (i + 1) * 16 && ch < (int)out_.pwm.size(); ch++) out_.pwm[ch] = 0;
	}
}

void Controller::setModuleRegulated(int index, bool regulated) {
	if (index < 0 || index >= MAX_MODULES) return;
	ModuleInfo &m = modules[index];
	if (m.regulated == regulated) return;
	m.regulated = regulated;
	drives[index].reset();
	m.power = DrivePowerInfo();
	if (regulated) {
		char buf[64];
		std::snprintf(buf, sizeof buf, "module %d: regulated driver (rev F)", index);
		pushEvent("module", buf);
	}
}

DriveCommand Controller::driveUpdate(int index, const DriveReading &r, uint64_t nowMs) {
	if (index < 0 || index >= MAX_MODULES || !modules[index].regulated) return DriveCommand();
	ModuleInfo &m = modules[index];
	const DriveFault before = m.power.fault;
	DriveCommand cmd = drives[index].update(cfg.drive, r, nowMs, m.power);
	if (m.power.fault != before) {
		char buf[80];
		if (m.power.fault != DriveFault::None)
			std::snprintf(buf, sizeof buf, "module %d: %s fault, strip power off (vin %.1f V)", index,
			              toString(m.power.fault), m.power.hasIn ? m.power.vin : 0.0f);
		else std::snprintf(buf, sizeof buf, "module %d: strip power on", index);
		pushEvent("drive", buf);
	}
	return cmd;
}

void Controller::setModule(int index, bool present, bool hasTemp, float tempC) {
	if (index < 0 || index >= MAX_MODULES) return;
	ModuleInfo &m = modules[index];
	if (m.present != present) {
		char buf[48];
		std::snprintf(buf, sizeof buf, "module %d (0x%02X) %s", index, m.addr(), present ? "connected" : "removed");
		pushEvent("module", buf);
	}
	m.present = present;
	if (!present) setModuleRegulated(index, false);
	m.hasTemp = present && hasTemp;
	m.tempC = tempC;
}

double Controller::maxTempC() const {
	double t = NAN;
	for (const ModuleInfo &m : modules)
		if (m.present && m.hasTemp && (std::isnan(t) || m.tempC > t)) t = m.tempC;
	return t;
}

bool Controller::anyModule() const { return moduleCount() > 0; }

int Controller::moduleCount() const {
	int n = 0;
	for (const ModuleInfo &m : modules) n += m.present ? 1 : 0;
	return n;
}

} // namespace aq
