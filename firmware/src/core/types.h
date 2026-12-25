// AquaLight core data model — mirrors app/shared/src/protocol.ts.
// Pure C++ (no Arduino). Field names follow the wire protocol.
#pragma once

#include <cstdint>
#include <string>
#include <vector>

namespace aq {

constexpr int PROTOCOL_VERSION = 1;
constexpr uint16_t UDP_DISCOVERY_PORT = 41234;
constexpr const char *UDP_DISCOVERY_PROBE = "AQUALIGHT?";
constexpr const char *MDNS_SERVICE = "_aqualight";
constexpr int MAX_MODULES = 4;
constexpr int CHANNELS_PER_MODULE = 16;
constexpr int MAX_CHANNELS = MAX_MODULES * CHANNELS_PER_MODULE;
constexpr int MAX_STRIPS = 16;
constexpr int MAX_KEYS_PER_STRIP = 48;
constexpr int MAX_EFFECT_WINDOWS = 16;
constexpr int MAX_SCENES = 8;
constexpr int DAY = 86400;

// ---------------------------------------------------------------- colors
/** Linear-light color, channels 0..1. `ww` = warm white (RGBWW strips only, 0 otherwise). */
struct Color {
	float r = 0, g = 0, b = 0, w = 0, ww = 0;
};

inline Color makeColor(double r = 0, double g = 0, double b = 0, double w = 0, double ww = 0) {
	Color c;
	c.r = (float)r;
	c.g = (float)g;
	c.b = (float)b;
	c.w = (float)w;
	c.ww = (float)ww;
	return c;
}

// ---------------------------------------------------------------- strips
enum class StripType : uint8_t { White, Rgb, Rgbw, Rgbww };

/** Number of physical channels per strip type (STRIP_CHANNELS[type].length). */
inline int stripChannelCount(StripType t) {
	switch (t) {
	case StripType::White: return 1;
	case StripType::Rgb: return 3;
	case StripType::Rgbw: return 4;
	case StripType::Rgbww: return 5;
	}
	return 0;
}

struct StripConfig {
	int id = 0;
	std::string name;
	StripType type = StripType::Rgbw;
	bool enabled = true;
	std::vector<int> channels;      // global PWM channel per strip channel
	float lengthIn = 48;
	float ledsPerIn = 1;
	std::vector<float> fullCurrentA; // amps at 100 % duty, same order as channels
	float maxDuty = 1;
	int position = -1; // physical mounting order, 0 = front (UI only); -1 = not set, normalized to id order
};

// ---------------------------------------------------------------- radio (docs/PROTOCOL.md "Radio")
/** Idle radio: ble = slow BLE advertising, Wi-Fi off until woken; wifi = Wi-Fi always joined; off = nothing. */
enum class RadioMode : uint8_t { Ble, Wifi, Off };
/** home = saved home Wi-Fi; shared = one AquaLight network that one tank hosts. */
enum class NetworkMode : uint8_t { Home, Shared };
/** auto = open the hotspot when no network can be joined; onDemand = only on a gesture / request. */
enum class HotspotMode : uint8_t { Auto, OnDemand };
/** RadioStatus.wifi. */
enum class WifiState : uint8_t { Off, Connecting, Station, Hotspot, Host };
/** Why Wi-Fi is up (RadioStatus.wake). */
enum class WakeReason : uint8_t { None, Always, Boot, App, Panel, Sync, Peers };

struct RadioConfig {
	RadioMode mode = RadioMode::Ble;
	NetworkMode network = NetworkMode::Home;
	HotspotMode hotspot = HotspotMode::Auto;
	int awakeMin = 10; // 1..120
	int syncH = 24;    // 0..168, 0 = never
	std::string sharedSsid = "AquaLight-Net";
	std::string sharedPass;
	bool lowTx = true;   // Wi-Fi 8.5 dBm / BLE -6 dBm (else 19.5 dBm / +3 dBm)
	int bleIntervalS = 2; // BLE advertising interval 1..10 s
};

struct RadioStatus {
	RadioMode mode = RadioMode::Ble;
	NetworkMode network = NetworkMode::Home;
	WifiState wifi = WifiState::Off;
	bool ble = false;
	int bleClients = 0;
	int32_t sleepInS = -1;
	WakeReason wake = WakeReason::None;
	int apClients = 0;
};

/** POST /api/radio, WS / BLE {"type":"radio"}. */
enum class RadioOp : uint8_t { Wake, Hotspot, Sleep };
struct RadioRequest {
	RadioOp op = RadioOp::Wake;
	int min = 0; // 0 = config awakeMin
};

// ---------------------------------------------------------------- panel LEDs (docs/PROTOCOL.md "Panel LEDs")
/** on = always on; idle = on after activity, dark idleS later; night = dimmed between nightFrom..nightTo; off. */
enum class PanelLedMode : uint8_t { On, Idle, Night, Off };

struct PanelLedConfig {
	PanelLedMode mode = PanelLedMode::On;
	int idleS = 10;    // 2..60, mode idle
	int nightPct = 50; // 1..100 perceived brightness, mode night
	int nightFrom = 18; // local hour 0..23, dim from (inclusive)
	int nightTo = 6;    // local hour 0..23, dim until (exclusive); wraps midnight; from == to = all day
};

// ---------------------------------------------------------------- drive voltage (driver rev F)
enum class DriveMode : uint8_t { Auto, Manual };

constexpr float DRIVE_NOMINAL_V = 12.0f;
constexpr float DRIVE_SAFE_MAX_V = 13.0f;
constexpr float DRIVE_ABS_MAX_V = 13.5f;
constexpr float DRIVE_MIN_VIN = 9.0f;

struct DriveConfig {
	DriveMode mode = DriveMode::Auto;
	float setV = 12.0f;      // manual strip voltage, 12.0..maxV
	float maxV = 13.0f;      // 12.0..13.5 (above 13.0 = expert)
	bool colorComp = true;   // scale W/G/B to keep the 12 V mix
	float iLimitA = 6.0f;    // regulator output current limit, 1..8 (default 6: the TPS55289 inductor limit acts at ~6.5 A out in boost)
};

struct DeviceConfig {
	std::string name = "AquaLight";
	std::vector<StripConfig> strips;
	uint32_t tickMs = 1000;
	uint32_t frameHz = 50;
	float gamma = 2.2f;
	uint32_t pwmHz = 1500;
	uint32_t i2cHz = 400000;
	float supplyV = 12;
	float powerBudgetW = 0;
	float thermalDerateC = 70;
	std::string tz = "UTC0";
	std::string ntpServer = "pool.ntp.org";
	RadioConfig radio;
	PanelLedConfig panelLeds;
	DriveConfig drive;
};

// ---------------------------------------------------------------- schedule
enum class Ease : uint8_t { Linear, Smooth, Step };

struct Keyframe {
	int32_t t = 0; // seconds after local midnight
	Color c;
	float i = 1;
	Ease ease = Ease::Smooth;
};

struct StripTimeline {
	int strip = 0;
	std::vector<Keyframe> keys; // sorted by t
};

enum class EffectType : uint8_t { None, Shimmer, Caustics, Clouds, Storm, Breathe, HueDrift, Twinkle };

/** Effect parameters. Kept in double: the phase math multiplies by large clock values. */
struct EffectParams {
	EffectType type = EffectType::None;
	double level = 0;
	double hueVar = 0;
	double speed = 1;
	double outerPeriodS = 60;
	double innerPeriodS = 4;
	double outerDepth = 0.5;
	double innerDepth = 0.5;
	uint32_t seed = 1;
};

struct EffectWindow {
	int32_t from = 0;
	int32_t to = 0;
	double fadeS = 0;
	std::vector<int> strips; // empty = all strips
	EffectParams effect;
};

struct Schedule {
	int version = 1;
	std::string name = "Schedule";
	uint32_t transitionMs = 2000;
	std::vector<StripTimeline> timelines;
	std::vector<EffectWindow> effects;
};

// ---------------------------------------------------------------- runtime state
enum class Mode : uint8_t { Off, Static, Schedule, Preview };

struct StaticStrip {
	int strip = 0;
	Color c;
	float i = 1;
};

/** A stored static look the front-panel MODE button steps through. */
struct Scene {
	std::string name;
	std::vector<StaticStrip> strips;
	EffectParams effect;
};

/** Who made the last change (DeviceState.lastChange). */
enum class ChangeSource : uint8_t { Boot, App, Panel };

struct PreviewRequest {
	double tod = 0;
	double speed = 1;
	double timeoutS = 0;
};

struct PreviewState {
	PreviewRequest req;
	double simTod = 0;
	double startedMs = 0;
	Mode prevMode = Mode::Schedule;
};

/** Partial update (POST /api/state, WS / BLE "state" op, buttons). */
struct StatePatch {
	bool hasPower = false;
	bool power = false;
	bool hasMode = false;
	Mode mode = Mode::Schedule;
	bool hasMaster = false;
	double master = 1;
	bool hasEffectsEnabled = false;
	bool effectsEnabled = true;
	bool hasEffectsLevel = false;
	double effectsLevel = 1;
	bool hasStatic = false;
	std::vector<StaticStrip> statics;
	bool hasStaticEffect = false;
	EffectParams staticEffect;
	bool hasScene = false; // select a stored scene (applied by the controller, not the engine)
	int scene = 0;
	bool hasPreview = false;  // key present
	bool previewNull = false; // ... and set to null
	PreviewRequest preview;
};

enum class TimeSource : uint8_t { None, Rtc, Ntp, Api };

struct TimeInfo {
	int64_t epoch = 0;
	std::string tz = "UTC0";
	int32_t tod = 0;
	bool valid = false;
	TimeSource source = TimeSource::None;
};

// ---------------------------------------------------------------- driver rev F power telemetry
enum class DriveStatus : uint8_t { Off, Ramp, Ok, Fault };
enum class DriveFault : uint8_t { None, Uv, Scp, Ocp, Ovp, I2c };

struct DrivePowerInfo {
	bool hasIn = false;  // INA226 IN read ok
	bool hasOut = false; // INA226 OUT read ok
	float vin = 0, iin = 0, pin = 0;
	float vout = 0, iout = 0, pout = 0;
	float setV = DRIVE_NOMINAL_V; // target from the config
	float actV = DRIVE_NOMINAL_V; // commanded now (ramps to setV)
	DriveStatus status = DriveStatus::Off;
	DriveFault fault = DriveFault::None;
};

struct ModuleInfo {
	int index = 0;
	bool present = false;
	bool hasTemp = false;
	float tempC = 0;
	/** Rev F: TPS55289 regulator found (kind 'regulated'); false = rev E ('fixed'). */
	bool regulated = false;
	DrivePowerInfo power;
	int addr() const { return 0x40 + index; }
};

/** Time-of-day the schedule uses while the clock is not set. */
constexpr int32_t FALLBACK_TOD = 12 * 3600;

} // namespace aq
