// JSON (de)serialization + validation for the AquaLight protocol types (ArduinoJson 7).
// Readers validate types, clamp ranges, enforce the protocol limits and sort keyframes.
#pragma once

#include "engine.h"
#include "types.h"

#include <ArduinoJson.h>
#include <string>

namespace aq {

// ---------------------------------------------------------------- enums <-> strings
const char *toString(Mode m);
const char *toString(StripType t);
const char *toString(Ease e);
const char *toString(EffectType t);
const char *toString(TimeSource s);
const char *toString(ChangeSource s);
bool parseMode(const char *s, Mode &out);
bool parseStripType(const char *s, StripType &out);
bool parseEase(const char *s, Ease &out);
bool parseEffectType(const char *s, EffectType &out);

/**
 * Numeric value of a JSON variant with full double precision. ArduinoJson 7.4 stores decimals
 * with <= 7 significant digits as float (86000.3 -> 86000.296875); this recovers the shortest
 * decimal of that float, i.e. the number as written, so the math matches engine.ts.
 */
double jsonNumber(JsonVariantConst v);

/** Round to 4 decimals (wire format for 0..1 values). */
double r4(double v);

// ---------------------------------------------------------------- writers
void writeColor(JsonObject o, const Color &c);
void writeEffect(JsonObject o, const EffectParams &e);
void writeConfig(JsonObject o, const DeviceConfig &cfg);
void writeSchedule(JsonObject o, const Schedule &s);
void writeTimeInfo(JsonObject o, const TimeInfo &t);
void writeModule(JsonObject o, const ModuleInfo &m);
void writeScenes(JsonArray a, const std::vector<Scene> &scenes);
/** The persisted subset of the engine state (state.json) + the selected scene. */
void writePersistedState(JsonObject o, const EngineState &st, int sceneIndex = -1);

// ---------------------------------------------------------------- readers
/** Result of a reader: ok, or an error message suitable for {"error": ...}. */
struct ParseError {
	std::string message;
	bool ok() const { return message.empty(); }
};

/** Full config. Missing fields keep the values already in `out` (pass the current / default config). */
bool readConfig(JsonVariantConst v, DeviceConfig &out, ParseError &err);
/** Make strip positions unique 0..n-1, keeping the given order (missing -> id order, ties -> id). */
void normalizePositions(std::vector<StripConfig> &strips);
/** Full schedule. Keys are sorted by t. */
bool readSchedule(JsonVariantConst v, Schedule &out, ParseError &err);
bool readStatePatch(JsonVariantConst v, StatePatch &out, ParseError &err);
bool readEffect(JsonVariantConst v, EffectParams &out, ParseError &err, const char *path = "effect");
bool readColor(JsonVariantConst v, Color &out, ParseError &err, const char *path = "c");
bool readTimeSet(JsonVariantConst v, int64_t &epoch, bool &hasTz, std::string &tz, ParseError &err);
bool readWifiSet(JsonVariantConst v, std::string &ssid, std::string &pass, ParseError &err);
/** Scene[] (at most MAX_SCENES). */
bool readScenes(JsonVariantConst v, std::vector<Scene> &out, ParseError &err);
/** state.json -> patch (lenient: bad fields are skipped). sceneIndex = -1 when absent. */
bool readPersistedState(JsonVariantConst v, StatePatch &out, int *sceneIndex = nullptr);

// ---------------------------------------------------------------- limits
constexpr size_t MAX_NAME_LEN = 32;
constexpr size_t MAX_TZ_LEN = 63;
constexpr size_t MAX_HOST_LEN = 63;
constexpr size_t MAX_SSID_LEN = 32;
constexpr size_t MAX_PASS_LEN = 64;
constexpr size_t MAX_BODY_BYTES = 32 * 1024;

} // namespace aq
