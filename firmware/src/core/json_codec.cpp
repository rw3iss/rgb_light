#include "json_codec.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>

namespace aq {

// ---------------------------------------------------------------- enums <-> strings
namespace {

const char *const MODE_NAMES[] = {"off", "static", "schedule", "preview"};
const char *const STRIP_TYPE_NAMES[] = {"white", "rgb", "rgbw", "rgbww"};
const char *const EASE_NAMES[] = {"linear", "smooth", "step"};
const char *const EFFECT_NAMES[] = {"none", "shimmer", "caustics", "clouds", "storm", "breathe", "hueDrift", "twinkle"};
const char *const TIME_SOURCE_NAMES[] = {"none", "rtc", "ntp", "api"};
const char *const CHANGE_SOURCE_NAMES[] = {"boot", "app", "panel"};
const char *const RADIO_MODE_NAMES[] = {"ble", "wifi", "off"};
const char *const NETWORK_MODE_NAMES[] = {"home", "shared"};
const char *const HOTSPOT_MODE_NAMES[] = {"auto", "onDemand"};
const char *const WIFI_STATE_NAMES[] = {"off", "connecting", "station", "hotspot", "host"};
const char *const WAKE_REASON_NAMES[] = {"none", "always", "boot", "app", "panel", "sync", "peers"};
const char *const RADIO_OP_NAMES[] = {"wake", "hotspot", "sleep"};
const char *const PANEL_LED_MODE_NAMES[] = {"on", "idle", "night", "off"};
const char *const DRIVE_MODE_NAMES[] = {"auto", "manual"};
const char *const DRIVE_STATUS_NAMES[] = {"off", "ramp", "ok", "fault"};
const char *const DRIVE_FAULT_NAMES[] = {"none", "uv", "scp", "ocp", "ovp", "i2c"};

template <typename E, size_t N> bool parseEnum(const char *s, const char *const (&names)[N], E &out) {
	if (!s) return false;
	for (size_t i = 0; i < N; i++) {
		if (std::strcmp(s, names[i]) == 0) {
			out = (E)i;
			return true;
		}
	}
	return false;
}

} // namespace

const char *toString(Mode m) { return MODE_NAMES[(int)m]; }
const char *toString(StripType t) { return STRIP_TYPE_NAMES[(int)t]; }
const char *toString(Ease e) { return EASE_NAMES[(int)e]; }
const char *toString(EffectType t) { return EFFECT_NAMES[(int)t]; }
const char *toString(TimeSource s) { return TIME_SOURCE_NAMES[(int)s]; }
const char *toString(ChangeSource s) { return CHANGE_SOURCE_NAMES[(int)s]; }
const char *toString(RadioMode m) { return RADIO_MODE_NAMES[(int)m]; }
const char *toString(NetworkMode m) { return NETWORK_MODE_NAMES[(int)m]; }
const char *toString(HotspotMode m) { return HOTSPOT_MODE_NAMES[(int)m]; }
const char *toString(WifiState s) { return WIFI_STATE_NAMES[(int)s]; }
const char *toString(WakeReason r) { return WAKE_REASON_NAMES[(int)r]; }
const char *toString(PanelLedMode m) { return PANEL_LED_MODE_NAMES[(int)m]; }
const char *toString(DriveMode m) { return DRIVE_MODE_NAMES[(int)m]; }
const char *toString(DriveStatus s) { return DRIVE_STATUS_NAMES[(int)s]; }
const char *toString(DriveFault f) { return DRIVE_FAULT_NAMES[(int)f]; }
bool parseMode(const char *s, Mode &out) { return parseEnum(s, MODE_NAMES, out); }
bool parseStripType(const char *s, StripType &out) { return parseEnum(s, STRIP_TYPE_NAMES, out); }
bool parseEase(const char *s, Ease &out) { return parseEnum(s, EASE_NAMES, out); }
bool parseEffectType(const char *s, EffectType &out) { return parseEnum(s, EFFECT_NAMES, out); }

double jsonNumber(JsonVariantConst v) {
	const double d = v.as<double>();
	if (!std::isfinite(d) || (d == std::floor(d) && std::fabs(d) < 9e15)) return d;
	const float f = (float)d;
	if ((double)f != d) return d; // stored as double: already exact
	// The parser built the float with float arithmetic (up to ~2 ULP off) from <= 7 significant
	// digits: pick the shortest decimal within 2 ULP.
	const double ulp = std::fabs((double)std::nextafter(f, INFINITY) - (double)f);
	char buf[32];
	for (int p = 1; p <= 7; p++) {
		std::snprintf(buf, sizeof buf, "%.*g", p, d);
		const double x = std::strtod(buf, nullptr);
		if (std::fabs(x - d) <= 2 * ulp) return x;
	}
	return d;
}

double r4(double v) { return std::round(v * 1e4) / 1e4; }

// ---------------------------------------------------------------- writers
void writeColor(JsonObject o, const Color &c) {
	o["r"] = r4(c.r);
	o["g"] = r4(c.g);
	o["b"] = r4(c.b);
	o["w"] = r4(c.w);
	o["ww"] = r4(c.ww);
}

void writeEffect(JsonObject o, const EffectParams &e) {
	o["type"] = toString(e.type);
	o["level"] = r4(e.level);
	o["hueVar"] = r4(e.hueVar);
	o["speed"] = r4(e.speed);
	o["outerPeriodS"] = r4(e.outerPeriodS);
	o["innerPeriodS"] = r4(e.innerPeriodS);
	o["outerDepth"] = r4(e.outerDepth);
	o["innerDepth"] = r4(e.innerDepth);
	o["seed"] = e.seed;
}

void writeConfig(JsonObject o, const DeviceConfig &cfg) {
	o["name"] = cfg.name;
	JsonArray strips = o["strips"].to<JsonArray>();
	for (const StripConfig &s : cfg.strips) {
		JsonObject so = strips.add<JsonObject>();
		so["id"] = s.id;
		so["name"] = s.name;
		so["type"] = toString(s.type);
		so["enabled"] = s.enabled;
		JsonArray ch = so["channels"].to<JsonArray>();
		for (int c : s.channels) ch.add(c);
		so["lengthIn"] = r4(s.lengthIn);
		so["ledsPerIn"] = r4(s.ledsPerIn);
		JsonArray fa = so["fullCurrentA"].to<JsonArray>();
		for (float a : s.fullCurrentA) fa.add(r4(a));
		so["maxDuty"] = r4(s.maxDuty);
		so["position"] = s.position;
	}
	o["tickMs"] = cfg.tickMs;
	o["frameHz"] = cfg.frameHz;
	o["gamma"] = r4(cfg.gamma);
	o["pwmHz"] = cfg.pwmHz;
	o["i2cHz"] = cfg.i2cHz;
	o["supplyV"] = r4(cfg.supplyV);
	o["powerBudgetW"] = r4(cfg.powerBudgetW);
	o["thermalDerateC"] = r4(cfg.thermalDerateC);
	o["tz"] = cfg.tz;
	o["ntpServer"] = cfg.ntpServer;
	writeRadioConfig(o["radio"].to<JsonObject>(), cfg.radio);
	writePanelLedConfig(o["panelLeds"].to<JsonObject>(), cfg.panelLeds);
	writeDriveConfig(o["drive"].to<JsonObject>(), cfg.drive);
}

void writeDriveConfig(JsonObject o, const DriveConfig &d) {
	o["mode"] = toString(d.mode);
	o["setV"] = std::round(d.setV * 10) / 10;
	o["maxV"] = std::round(d.maxV * 10) / 10;
	o["colorComp"] = d.colorComp;
	o["iLimitA"] = std::round(d.iLimitA * 10) / 10;
}

void writePanelLedConfig(JsonObject o, const PanelLedConfig &p) {
	o["mode"] = toString(p.mode);
	o["idleS"] = p.idleS;
	o["nightPct"] = p.nightPct;
	o["nightFrom"] = p.nightFrom;
	o["nightTo"] = p.nightTo;
}

void writeRadioConfig(JsonObject o, const RadioConfig &r) {
	o["mode"] = toString(r.mode);
	o["network"] = toString(r.network);
	o["hotspot"] = toString(r.hotspot);
	o["awakeMin"] = r.awakeMin;
	o["syncH"] = r.syncH;
	o["sharedSsid"] = r.sharedSsid;
	o["sharedPass"] = r.sharedPass;
	o["lowTx"] = r.lowTx;
	o["bleIntervalS"] = r.bleIntervalS;
}

void writeRadioStatus(JsonObject o, const RadioStatus &s) {
	o["mode"] = toString(s.mode);
	o["network"] = toString(s.network);
	o["wifi"] = toString(s.wifi);
	o["ble"] = s.ble;
	o["bleClients"] = s.bleClients;
	o["sleepInS"] = s.sleepInS;
	o["wake"] = toString(s.wake);
	o["apClients"] = s.apClients;
}

void writeSchedule(JsonObject o, const Schedule &s) {
	o["version"] = s.version;
	o["name"] = s.name;
	o["transitionMs"] = s.transitionMs;
	JsonArray tls = o["timelines"].to<JsonArray>();
	for (const StripTimeline &tl : s.timelines) {
		JsonObject to = tls.add<JsonObject>();
		to["strip"] = tl.strip;
		JsonArray keys = to["keys"].to<JsonArray>();
		for (const Keyframe &k : tl.keys) {
			JsonObject ko = keys.add<JsonObject>();
			ko["t"] = k.t;
			writeColor(ko["c"].to<JsonObject>(), k.c);
			ko["i"] = r4(k.i);
			ko["ease"] = toString(k.ease);
		}
	}
	JsonArray effects = o["effects"].to<JsonArray>();
	for (const EffectWindow &w : s.effects) {
		JsonObject wo = effects.add<JsonObject>();
		wo["from"] = w.from;
		wo["to"] = w.to;
		wo["fadeS"] = r4(w.fadeS);
		JsonArray st = wo["strips"].to<JsonArray>();
		for (int id : w.strips) st.add(id);
		writeEffect(wo["effect"].to<JsonObject>(), w.effect);
	}
}

void writeTimeInfo(JsonObject o, const TimeInfo &t) {
	o["epoch"] = t.epoch;
	o["tz"] = t.tz;
	o["tod"] = t.tod;
	o["valid"] = t.valid;
	o["source"] = toString(t.source);
}

void writeModule(JsonObject o, const ModuleInfo &m) {
	o["index"] = m.index;
	o["addr"] = m.addr();
	o["present"] = m.present;
	if (m.present && m.hasTemp) o["tempC"] = std::round(m.tempC * 10) / 10;
	else o["tempC"] = nullptr;
	if (!m.present) return;
	o["kind"] = m.regulated ? "regulated" : "fixed";
	if (!m.regulated) return;
	const DrivePowerInfo &p = m.power;
	JsonObject po = o["power"].to<JsonObject>();
	auto put = [&](const char *key, bool has, double v, double scale) {
		if (has) po[key] = std::round(v * scale) / scale;
		else po[key] = nullptr;
	};
	put("vin", p.hasIn, p.vin, 100);
	put("iin", p.hasIn, p.iin, 1000);
	put("vout", p.hasOut, p.vout, 100);
	put("iout", p.hasOut, p.iout, 1000);
	put("pin", p.hasIn, p.pin, 100);
	put("pout", p.hasOut, p.pout, 100);
	const bool hasEff = p.hasIn && p.hasOut && p.pin >= 1;
	put("eff", hasEff, hasEff ? std::min(1.0, (double)p.pout / p.pin) : 0, 1000);
	po["setV"] = std::round(p.setV * 100) / 100;
	po["actV"] = std::round(p.actV * 100) / 100;
	po["status"] = toString(p.status);
	if (p.fault != DriveFault::None) po["fault"] = toString(p.fault);
	else po["fault"] = nullptr;
}

namespace {
void writeStatics(JsonArray arr, const std::vector<StaticStrip> &statics) {
	for (const StaticStrip &s : statics) {
		JsonObject so = arr.add<JsonObject>();
		so["strip"] = s.strip;
		writeColor(so["c"].to<JsonObject>(), s.c);
		so["i"] = r4(s.i);
	}
}
} // namespace

void writeScenes(JsonArray a, const std::vector<Scene> &scenes) {
	for (const Scene &sc : scenes) {
		JsonObject o = a.add<JsonObject>();
		o["name"] = sc.name;
		writeStatics(o["strips"].to<JsonArray>(), sc.strips);
		writeEffect(o["effect"].to<JsonObject>(), sc.effect);
	}
}

void writePersistedState(JsonObject o, const EngineState &st, int sceneIndex) {
	o["power"] = st.power;
	const Mode mode = st.mode == Mode::Preview ? (st.hasPreview ? st.preview.prevMode : Mode::Schedule) : st.mode;
	o["mode"] = toString(mode);
	o["master"] = r4(st.master);
	o["effectsEnabled"] = st.effectsEnabled;
	o["effectsLevel"] = r4(st.effectsLevel);
	writeStatics(o["static"].to<JsonArray>(), st.statics);
	writeEffect(o["staticEffect"].to<JsonObject>(), st.staticEffect);
	o["sceneIndex"] = sceneIndex;
}

// ---------------------------------------------------------------- readers
namespace {

/** Field accessors. Each returns false (and sets err) on a type error; a missing / null field is not an error. */
class Reader {
public:
	explicit Reader(ParseError &err) : err_(err) {}

	bool fail(const std::string &path, const char *msg) {
		if (err_.ok()) err_.message = path + ": " + msg;
		return false;
	}

	static std::string join(const std::string &path, const char *key) { return path.empty() ? key : path + "." + key; }
	static std::string idx(const std::string &path, size_t i) { return path + "[" + std::to_string(i) + "]"; }

	bool object(JsonVariantConst v, const std::string &path) {
		if (!v.is<JsonObjectConst>()) return fail(path.empty() ? "body" : path, "expected an object");
		return true;
	}

	/** Number field, clamped to [lo, hi]. */
	bool num(JsonObjectConst o, const char *key, const std::string &path, double lo, double hi, double &out,
	         bool required = false) {
		JsonVariantConst v = o[key];
		if (v.isNull()) return required ? fail(join(path, key), "required") : true;
		if (!v.is<double>() || v.is<bool>()) return fail(join(path, key), "expected a number");
		double d = jsonNumber(v);
		if (!std::isfinite(d)) return fail(join(path, key), "expected a finite number");
		out = std::min(hi, std::max(lo, d));
		return true;
	}

	template <typename T>
	bool numAs(JsonObjectConst o, const char *key, const std::string &path, double lo, double hi, T &out,
	           bool required = false) {
		double d = (double)out;
		if (!num(o, key, path, lo, hi, d, required)) return false;
		out = (T)d;
		return true;
	}

	/** Integer field (rounded), clamped to [lo, hi]. */
	template <typename T>
	bool integer(JsonObjectConst o, const char *key, const std::string &path, double lo, double hi, T &out,
	             bool required = false) {
		double d = (double)out;
		if (!num(o, key, path, lo, hi, d, required)) return false;
		out = (T)std::llround(d);
		return true;
	}

	bool boolean(JsonObjectConst o, const char *key, const std::string &path, bool &out, bool required = false) {
		JsonVariantConst v = o[key];
		if (v.isNull()) return required ? fail(join(path, key), "required") : true;
		if (!v.is<bool>()) return fail(join(path, key), "expected a boolean");
		out = v.as<bool>();
		return true;
	}

	/** String field, truncated to maxLen bytes. */
	bool str(JsonObjectConst o, const char *key, const std::string &path, size_t maxLen, std::string &out,
	         bool required = false) {
		JsonVariantConst v = o[key];
		if (v.isNull()) return required ? fail(join(path, key), "required") : true;
		if (!v.is<const char *>()) return fail(join(path, key), "expected a string");
		out = v.as<const char *>();
		if (out.size() > maxLen) out.resize(maxLen);
		return true;
	}

	/** Array field with at most maxLen entries. Sets `arr`; returns true with arr null when missing. */
	bool array(JsonObjectConst o, const char *key, const std::string &path, size_t maxLen, JsonArrayConst &arr,
	           bool required = false) {
		JsonVariantConst v = o[key];
		if (v.isNull()) return required ? fail(join(path, key), "required") : true;
		if (!v.is<JsonArrayConst>()) return fail(join(path, key), "expected an array");
		arr = v.as<JsonArrayConst>();
		if (arr.size() > maxLen) {
			std::string msg = "at most " + std::to_string(maxLen) + " entries";
			return fail(join(path, key), msg.c_str());
		}
		return true;
	}

private:
	ParseError &err_;
};

/** JavaScript ToUint32 (seed >>> 0). */
uint32_t jsUint32(double d) {
	double t = std::trunc(d);
	double m = std::fmod(t, 4294967296.0);
	if (m < 0) m += 4294967296.0;
	return (uint32_t)m;
}

bool readColorAt(Reader &r, JsonVariantConst v, const std::string &path, Color &out) {
	if (!r.object(v, path)) return false;
	JsonObjectConst o = v.as<JsonObjectConst>();
	return r.numAs(o, "r", path, 0, 1, out.r) && r.numAs(o, "g", path, 0, 1, out.g) &&
	       r.numAs(o, "b", path, 0, 1, out.b) && r.numAs(o, "w", path, 0, 1, out.w) &&
	       r.numAs(o, "ww", path, 0, 1, out.ww);
}

bool readEffectAt(Reader &r, JsonVariantConst v, const std::string &path, EffectParams &out) {
	if (!r.object(v, path)) return false;
	JsonObjectConst o = v.as<JsonObjectConst>();
	JsonVariantConst type = o["type"];
	if (!type.isNull()) {
		if (!type.is<const char *>() || !parseEffectType(type.as<const char *>(), out.type))
			return r.fail(Reader::join(path, "type"), "unknown effect type");
	}
	double seed = out.seed;
	if (!(r.num(o, "level", path, 0, 1, out.level) && r.num(o, "hueVar", path, 0, 1, out.hueVar) &&
	      r.num(o, "speed", path, 0.1, 10, out.speed) && r.num(o, "outerPeriodS", path, 0.5, 86400, out.outerPeriodS) &&
	      r.num(o, "innerPeriodS", path, 0.05, 3600, out.innerPeriodS) &&
	      r.num(o, "outerDepth", path, 0, 1, out.outerDepth) && r.num(o, "innerDepth", path, 0, 1, out.innerDepth) &&
	      r.num(o, "seed", path, -4294967296.0, 4294967296.0, seed)))
		return false;
	out.seed = jsUint32(seed);
	return true;
}

bool readStrip(Reader &r, JsonVariantConst v, const std::string &path, StripConfig &s) {
	if (!r.object(v, path)) return false;
	JsonObjectConst o = v.as<JsonObjectConst>();
	if (!r.integer(o, "id", path, 0, MAX_STRIPS - 1, s.id, true)) return false;
	JsonVariantConst type = o["type"];
	if (!type.is<const char *>() || !parseStripType(type.as<const char *>(), s.type))
		return r.fail(Reader::join(path, "type"), "expected white | rgb | rgbw | rgbww");
	if (!r.str(o, "name", path, MAX_NAME_LEN, s.name) || !r.boolean(o, "enabled", path, s.enabled) ||
	    !r.numAs(o, "lengthIn", path, 0, 10000, s.lengthIn) || !r.numAs(o, "ledsPerIn", path, 0, 100, s.ledsPerIn) ||
	    !r.numAs(o, "maxDuty", path, 0, 1, s.maxDuty) || !r.integer(o, "position", path, 0, 1000, s.position))
		return false;
	const size_t n = (size_t)stripChannelCount(s.type);
	JsonArrayConst ch;
	if (!r.array(o, "channels", path, 5, ch, true)) return false;
	if (ch.size() != n) {
		std::string msg = "expected " + std::to_string(n) + " channels for type " + toString(s.type);
		return r.fail(Reader::join(path, "channels"), msg.c_str());
	}
	s.channels.clear();
	for (size_t i = 0; i < ch.size(); i++) {
		JsonVariantConst c = ch[i];
		if (!c.is<int>() || c.as<int>() < 0 || c.as<int>() >= MAX_CHANNELS)
			return r.fail(Reader::idx(Reader::join(path, "channels"), i), "expected an integer 0..63");
		s.channels.push_back(c.as<int>());
	}
	JsonArrayConst fa;
	if (!r.array(o, "fullCurrentA", path, 5, fa)) return false;
	if (!fa.isNull()) s.fullCurrentA.clear();
	for (size_t i = 0; i < fa.size(); i++) {
		JsonVariantConst a = fa[i];
		if (!a.is<double>() || a.is<bool>())
			return r.fail(Reader::idx(Reader::join(path, "fullCurrentA"), i), "expected a number");
		s.fullCurrentA.push_back((float)std::min(50.0, std::max(0.0, jsonNumber(a))));
	}
	s.fullCurrentA.resize(n, 0.0f);
	return true;
}

bool readStaticsAt(Reader &r, JsonObjectConst o, const char *key, const std::string &parent,
                   std::vector<StaticStrip> &out) {
	JsonArrayConst arr;
	if (!r.array(o, key, parent, MAX_STRIPS, arr)) return false;
	const std::string base = Reader::join(parent, key);
	out.clear();
	for (size_t i = 0; i < arr.size(); i++) {
		const std::string path = Reader::idx(base, i);
		if (!r.object(arr[i], path)) return false;
		JsonObjectConst so = arr[i].as<JsonObjectConst>();
		StaticStrip s;
		if (!r.integer(so, "strip", path, 0, MAX_STRIPS - 1, s.strip, true)) return false;
		if (so["c"].isNull()) return r.fail(Reader::join(path, "c"), "required");
		if (!readColorAt(r, so["c"], Reader::join(path, "c"), s.c) || !r.numAs(so, "i", path, 0, 1, s.i)) return false;
		out.push_back(s);
	}
	return true;
}

} // namespace

bool readColor(JsonVariantConst v, Color &out, ParseError &err, const char *path) {
	Reader r(err);
	return readColorAt(r, v, path, out);
}

bool readEffect(JsonVariantConst v, EffectParams &out, ParseError &err, const char *path) {
	Reader r(err);
	return readEffectAt(r, v, path, out);
}

void normalizePositions(std::vector<StripConfig> &strips) {
	std::vector<size_t> order(strips.size());
	for (size_t i = 0; i < order.size(); i++) order[i] = i;
	auto key = [&](size_t i) { return strips[i].position >= 0 ? strips[i].position : strips[i].id; };
	std::stable_sort(order.begin(), order.end(), [&](size_t a, size_t b) {
		return key(a) != key(b) ? key(a) < key(b) : strips[a].id < strips[b].id;
	});
	for (size_t rank = 0; rank < order.size(); rank++) strips[order[rank]].position = (int)rank;
}

bool readConfig(JsonVariantConst v, DeviceConfig &out, ParseError &err) {
	Reader r(err);
	if (!r.object(v, "")) return false;
	JsonObjectConst o = v.as<JsonObjectConst>();
	DeviceConfig c = out;
	if (!(r.str(o, "name", "", MAX_NAME_LEN, c.name) && r.integer(o, "tickMs", "", 100, 60000, c.tickMs) &&
	      r.integer(o, "frameHz", "", 1, 100, c.frameHz) && r.numAs(o, "gamma", "", 1, 4, c.gamma) &&
	      r.integer(o, "pwmHz", "", 24, 1526, c.pwmHz) && r.integer(o, "i2cHz", "", 10000, 1000000, c.i2cHz) &&
	      r.numAs(o, "supplyV", "", 1, 60, c.supplyV) && r.numAs(o, "powerBudgetW", "", 0, 10000, c.powerBudgetW) &&
	      r.numAs(o, "thermalDerateC", "", 20, 125, c.thermalDerateC) && r.str(o, "tz", "", MAX_TZ_LEN, c.tz) &&
	      r.str(o, "ntpServer", "", MAX_HOST_LEN, c.ntpServer)))
		return false;
	if (c.name.empty()) c.name = "AquaLight";
	if (c.tz.empty()) c.tz = "UTC0";
	JsonArrayConst strips;
	if (!r.array(o, "strips", "", MAX_STRIPS, strips)) return false;
	if (!strips.isNull()) {
		c.strips.clear();
		for (size_t i = 0; i < strips.size(); i++) {
			StripConfig s;
			s.name = "Strip " + std::to_string(i + 1);
			if (!readStrip(r, strips[i], Reader::idx("strips", i), s)) return false;
			for (const StripConfig &prev : c.strips)
				if (prev.id == s.id) return r.fail(Reader::idx("strips", i), "duplicate strip id");
			c.strips.push_back(s);
		}
	}
	normalizePositions(c.strips);
	if (!o["radio"].isNull() && !readRadioConfig(o["radio"], c.radio, err, "radio")) return false;
	if (!o["panelLeds"].isNull() && !readPanelLedConfig(o["panelLeds"], c.panelLeds, err, "panelLeds")) return false;
	if (!o["drive"].isNull() && !readDriveConfig(o["drive"], c.drive, err, "drive")) return false;
	out = c;
	return true;
}

bool readRadioConfig(JsonVariantConst v, RadioConfig &out, ParseError &err, const char *path) {
	Reader r(err);
	if (!r.object(v, path)) return false;
	JsonObjectConst o = v.as<JsonObjectConst>();
	RadioConfig c = out;
	auto enumField = [&](const char *key, auto parse, const char *expected) {
		JsonVariantConst f = o[key];
		if (f.isNull()) return true;
		if (!f.template is<const char *>() || !parse(f.template as<const char *>()))
			return r.fail(Reader::join(path, key), expected);
		return true;
	};
	if (!enumField("mode", [&](const char *s) { return parseEnum(s, RADIO_MODE_NAMES, c.mode); }, "expected ble | wifi | off") ||
	    !enumField("network", [&](const char *s) { return parseEnum(s, NETWORK_MODE_NAMES, c.network); },
	               "expected home | shared") ||
	    !enumField("hotspot", [&](const char *s) { return parseEnum(s, HOTSPOT_MODE_NAMES, c.hotspot); },
	               "expected auto | onDemand") ||
	    !r.integer(o, "awakeMin", path, 1, MAX_AWAKE_MIN, c.awakeMin) ||
	    !r.integer(o, "syncH", path, 0, MAX_SYNC_H, c.syncH) || !r.boolean(o, "lowTx", path, c.lowTx) ||
	    !r.integer(o, "bleIntervalS", path, 1, MAX_BLE_INTERVAL_S, c.bleIntervalS))
		return false;
	JsonVariantConst ssid = o["sharedSsid"];
	if (!ssid.isNull()) {
		if (!ssid.is<const char *>()) return r.fail(Reader::join(path, "sharedSsid"), "expected a string");
		c.sharedSsid = ssid.as<const char *>();
		if (c.sharedSsid.empty() || c.sharedSsid.size() > MAX_SSID_LEN)
			return r.fail(Reader::join(path, "sharedSsid"), "expected 1..32 bytes");
	}
	JsonVariantConst pass = o["sharedPass"];
	if (!pass.isNull()) {
		if (!pass.is<const char *>()) return r.fail(Reader::join(path, "sharedPass"), "expected a string");
		c.sharedPass = pass.as<const char *>();
		bool printable = true;
		for (unsigned char ch : c.sharedPass) printable = printable && ch >= 0x20 && ch <= 0x7E;
		if (!c.sharedPass.empty() && (c.sharedPass.size() < 8 || c.sharedPass.size() > 63 || !printable))
			return r.fail(Reader::join(path, "sharedPass"), "expected '' or 8..63 printable ASCII characters");
	}
	if (c.network == NetworkMode::Shared && c.sharedPass.empty())
		return r.fail(Reader::join(path, "sharedPass"),
		              "network shared needs a password of 8..63 printable ASCII characters");
	out = c;
	return true;
}

bool readPanelLedConfig(JsonVariantConst v, PanelLedConfig &out, ParseError &err, const char *path) {
	Reader r(err);
	if (!r.object(v, path)) return false;
	JsonObjectConst o = v.as<JsonObjectConst>();
	PanelLedConfig c = out;
	JsonVariantConst mode = o["mode"];
	if (!mode.isNull() &&
	    (!mode.is<const char *>() || !parseEnum(mode.as<const char *>(), PANEL_LED_MODE_NAMES, c.mode)))
		return r.fail(Reader::join(path, "mode"), "expected on | idle | night | off");
	if (!r.integer(o, "idleS", path, MIN_LED_IDLE_S, MAX_LED_IDLE_S, c.idleS) ||
	    !r.integer(o, "nightPct", path, 1, 100, c.nightPct) || !r.integer(o, "nightFrom", path, 0, 23, c.nightFrom) ||
	    !r.integer(o, "nightTo", path, 0, 23, c.nightTo))
		return false;
	out = c;
	return true;
}

bool readDriveConfig(JsonVariantConst v, DriveConfig &out, ParseError &err, const char *path) {
	Reader r(err);
	if (!r.object(v, path)) return false;
	JsonObjectConst o = v.as<JsonObjectConst>();
	DriveConfig c = out;
	JsonVariantConst mode = o["mode"];
	if (!mode.isNull() && (!mode.is<const char *>() || !parseEnum(mode.as<const char *>(), DRIVE_MODE_NAMES, c.mode)))
		return r.fail(Reader::join(path, "mode"), "expected auto | manual");
	if (!r.numAs(o, "maxV", path, DRIVE_NOMINAL_V, DRIVE_ABS_MAX_V, c.maxV) ||
	    !r.numAs(o, "setV", path, DRIVE_NOMINAL_V, DRIVE_ABS_MAX_V, c.setV) ||
	    !r.boolean(o, "colorComp", path, c.colorComp) || !r.numAs(o, "iLimitA", path, 1, 8, c.iLimitA))
		return false;
	c.maxV = std::round(c.maxV * 10) / 10;
	c.setV = std::min(std::round(c.setV * 10) / 10, c.maxV);
	c.iLimitA = std::round(c.iLimitA * 10) / 10;
	out = c;
	return true;
}

bool readRadioRequest(JsonVariantConst v, RadioRequest &out, ParseError &err) {
	Reader r(err);
	if (!r.object(v, "")) return false;
	JsonObjectConst o = v.as<JsonObjectConst>();
	RadioRequest q;
	JsonVariantConst op = o["op"];
	if (!op.is<const char *>() || !parseEnum(op.as<const char *>(), RADIO_OP_NAMES, q.op))
		return r.fail("op", "expected wake | hotspot | sleep");
	if (!o["min"].isNull()) {
		q.min = 1;
		if (!r.integer(o, "min", "", 1, MAX_AWAKE_MIN, q.min)) return false;
	}
	out = q;
	return true;
}

bool readSchedule(JsonVariantConst v, Schedule &out, ParseError &err) {
	Reader r(err);
	if (!r.object(v, "")) return false;
	JsonObjectConst o = v.as<JsonObjectConst>();
	Schedule s;
	if (!o["version"].isNull() && !(o["version"].is<int>() && o["version"].as<int>() == 1))
		return r.fail("version", "unsupported schedule version (expected 1)");
	if (!r.str(o, "name", "", MAX_NAME_LEN, s.name) || !r.integer(o, "transitionMs", "", 0, 600000, s.transitionMs))
		return false;

	JsonArrayConst tls;
	if (!r.array(o, "timelines", "", MAX_STRIPS, tls)) return false;
	for (size_t i = 0; i < tls.size(); i++) {
		const std::string path = Reader::idx("timelines", i);
		if (!r.object(tls[i], path)) return false;
		JsonObjectConst to = tls[i].as<JsonObjectConst>();
		StripTimeline tl;
		if (!r.integer(to, "strip", path, 0, MAX_STRIPS - 1, tl.strip, true)) return false;
		for (const StripTimeline &prev : s.timelines)
			if (prev.strip == tl.strip) return r.fail(path, "duplicate strip timeline");
		JsonArrayConst keys;
		if (!r.array(to, "keys", path, MAX_KEYS_PER_STRIP, keys, true)) return false;
		for (size_t k = 0; k < keys.size(); k++) {
			const std::string kp = Reader::idx(Reader::join(path, "keys"), k);
			if (!r.object(keys[k], kp)) return false;
			JsonObjectConst ko = keys[k].as<JsonObjectConst>();
			Keyframe key;
			if (!r.integer(ko, "t", kp, 0, DAY - 1, key.t, true)) return false;
			if (ko["c"].isNull()) return r.fail(Reader::join(kp, "c"), "required");
			if (!readColorAt(r, ko["c"], Reader::join(kp, "c"), key.c)) return false;
			if (!r.numAs(ko, "i", kp, 0, 1, key.i)) return false;
			JsonVariantConst ease = ko["ease"];
			if (!ease.isNull() && (!ease.is<const char *>() || !parseEase(ease.as<const char *>(), key.ease)))
				return r.fail(Reader::join(kp, "ease"), "expected linear | smooth | step");
			tl.keys.push_back(key);
		}
		std::stable_sort(tl.keys.begin(), tl.keys.end(), [](const Keyframe &a, const Keyframe &b) { return a.t < b.t; });
		s.timelines.push_back(tl);
	}

	JsonArrayConst effects;
	if (!r.array(o, "effects", "", MAX_EFFECT_WINDOWS, effects)) return false;
	for (size_t i = 0; i < effects.size(); i++) {
		const std::string path = Reader::idx("effects", i);
		if (!r.object(effects[i], path)) return false;
		JsonObjectConst wo = effects[i].as<JsonObjectConst>();
		EffectWindow w;
		if (!r.integer(wo, "from", path, 0, DAY - 1, w.from, true) || !r.integer(wo, "to", path, 0, DAY - 1, w.to, true) ||
		    !r.num(wo, "fadeS", path, 0, DAY, w.fadeS))
			return false;
		JsonArrayConst ids;
		if (!r.array(wo, "strips", path, MAX_STRIPS, ids)) return false;
		for (size_t k = 0; k < ids.size(); k++) {
			JsonVariantConst id = ids[k];
			if (!id.is<int>() || id.as<int>() < 0 || id.as<int>() >= MAX_STRIPS)
				return r.fail(Reader::idx(Reader::join(path, "strips"), k), "expected a strip id 0..15");
			w.strips.push_back(id.as<int>());
		}
		if (wo["effect"].isNull()) return r.fail(Reader::join(path, "effect"), "required");
		if (!readEffectAt(r, wo["effect"], Reader::join(path, "effect"), w.effect)) return false;
		s.effects.push_back(w);
	}
	out = s;
	return true;
}

bool readStatePatch(JsonVariantConst v, StatePatch &out, ParseError &err) {
	Reader r(err);
	if (!r.object(v, "")) return false;
	JsonObjectConst o = v.as<JsonObjectConst>();
	StatePatch p;
	if (!o["power"].isNull()) {
		if (!r.boolean(o, "power", "", p.power)) return false;
		p.hasPower = true;
	}
	if (!o["mode"].isNull()) {
		if (!o["mode"].is<const char *>() || !parseMode(o["mode"].as<const char *>(), p.mode))
			return r.fail("mode", "expected off | static | schedule | preview");
		p.hasMode = true;
	}
	if (!o["master"].isNull()) {
		if (!r.num(o, "master", "", 0, 1, p.master)) return false;
		p.hasMaster = true;
	}
	if (!o["effectsEnabled"].isNull()) {
		if (!r.boolean(o, "effectsEnabled", "", p.effectsEnabled)) return false;
		p.hasEffectsEnabled = true;
	}
	if (!o["effectsLevel"].isNull()) {
		if (!r.num(o, "effectsLevel", "", 0, 1, p.effectsLevel)) return false;
		p.hasEffectsLevel = true;
	}
	if (!o["static"].isNull()) {
		if (!readStaticsAt(r, o, "static", "", p.statics)) return false;
		p.hasStatic = true;
	}
	if (!o["staticEffect"].isNull()) {
		if (!readEffectAt(r, o["staticEffect"], "staticEffect", p.staticEffect)) return false;
		p.hasStaticEffect = true;
	}
	if (!o["scene"].isNull()) {
		if (!r.integer(o, "scene", "", -1e9, 1e9, p.scene)) return false;
		if (p.scene < 0 || p.scene >= MAX_SCENES) return r.fail("scene", "expected a scene index 0..7");
		p.hasScene = true;
	}
	if (!o["preview"].isUnbound()) {
		p.hasPreview = true;
		JsonVariantConst pv = o["preview"];
		if (pv.isNull()) {
			p.previewNull = true;
		} else {
			if (!r.object(pv, "preview")) return false;
			JsonObjectConst po = pv.as<JsonObjectConst>();
			if (!r.num(po, "tod", "preview", 0, DAY - 1, p.preview.tod) ||
			    !r.num(po, "speed", "preview", 0, 86400, p.preview.speed) ||
			    !r.num(po, "timeoutS", "preview", 0, 86400, p.preview.timeoutS))
				return false;
		}
	}
	out = p;
	return true;
}

bool readTimeSet(JsonVariantConst v, int64_t &epoch, bool &hasTz, std::string &tz, ParseError &err) {
	Reader r(err);
	if (!r.object(v, "")) return false;
	JsonObjectConst o = v.as<JsonObjectConst>();
	double e = 0;
	// 2000-01-01 .. 2099-12-31 (the PCF8563 stores a 2-digit year)
	if (!r.num(o, "epoch", "", 946684800.0, 4102444799.0, e, true)) return false;
	epoch = (int64_t)std::floor(e);
	hasTz = !o["tz"].isNull();
	if (hasTz) {
		if (!r.str(o, "tz", "", MAX_TZ_LEN, tz)) return false;
		if (tz.empty()) return r.fail("tz", "must not be empty");
	}
	return true;
}

bool readWifiSet(JsonVariantConst v, std::string &ssid, std::string &pass, ParseError &err) {
	Reader r(err);
	if (!r.object(v, "")) return false;
	JsonObjectConst o = v.as<JsonObjectConst>();
	JsonVariantConst s = o["ssid"];
	if (!s.is<const char *>() || std::strlen(s.as<const char *>()) == 0 ||
	    std::strlen(s.as<const char *>()) > MAX_SSID_LEN)
		return r.fail("ssid", "expected a string of 1..32 bytes");
	JsonVariantConst p = o["pass"];
	if (!p.isNull() && (!p.is<const char *>() || std::strlen(p.as<const char *>()) > MAX_PASS_LEN))
		return r.fail("pass", "expected a string of 0..64 bytes");
	ssid = s.as<const char *>();
	pass = p.isNull() ? "" : p.as<const char *>();
	if (!pass.empty() && pass.size() < 8) return r.fail("pass", "WPA2 passwords have at least 8 characters");
	return true;
}

bool readScenes(JsonVariantConst v, std::vector<Scene> &out, ParseError &err) {
	Reader r(err);
	if (!v.is<JsonArrayConst>()) return r.fail("body", "expected an array of scenes");
	JsonArrayConst arr = v.as<JsonArrayConst>();
	if (arr.size() > (size_t)MAX_SCENES) return r.fail("body", "at most 8 scenes");
	std::vector<Scene> scenes;
	for (size_t i = 0; i < arr.size(); i++) {
		const std::string path = Reader::idx("", i);
		if (!r.object(arr[i], path)) return false;
		JsonObjectConst o = arr[i].as<JsonObjectConst>();
		Scene sc;
		sc.name = "Scene " + std::to_string(i + 1);
		if (!r.str(o, "name", path, MAX_NAME_LEN, sc.name)) return false;
		if (!readStaticsAt(r, o, "strips", path, sc.strips)) return false;
		if (!o["effect"].isNull() && !readEffectAt(r, o["effect"], Reader::join(path, "effect"), sc.effect)) return false;
		scenes.push_back(sc);
	}
	out = scenes;
	return true;
}

bool readPersistedState(JsonVariantConst v, StatePatch &out, int *sceneIndex) {
	if (sceneIndex) {
		JsonVariantConst si = v["sceneIndex"];
		*sceneIndex = si.is<int>() && si.as<int>() >= 0 && si.as<int>() < MAX_SCENES ? si.as<int>() : -1;
	}
	ParseError err;
	StatePatch p;
	if (!readStatePatch(v, p, err)) {
		// Corrupt file: fall back to field-by-field reading of the simple values only.
		p = StatePatch{};
		JsonObjectConst o = v.as<JsonObjectConst>();
		if (o.isNull()) return false;
		if (o["power"].is<bool>()) {
			p.hasPower = true;
			p.power = o["power"].as<bool>();
		}
		if (o["mode"].is<const char *>() && parseMode(o["mode"].as<const char *>(), p.mode)) p.hasMode = true;
	}
	p.hasPreview = false;
	p.hasScene = false;
	if (p.hasMode && p.mode == Mode::Preview) p.mode = Mode::Schedule;
	out = p;
	return true;
}

} // namespace aq
