// AquaLight controller: owns config / schedule / engine / runtime status and implements the
// device API (HTTP routes, WebSocket / BLE client messages, buttons) on top of the engine.
// Pure C++ so it runs in the native tests; the ESP32 side supplies a Platform and drives
// tick() / frame() from the main loop. Not thread-safe: callers serialize access (see main.cpp).
#pragma once

#include "buttons.h"
#include "drive.h"
#include "engine.h"
#include "json_codec.h"
#include "radio_policy.h"
#include "status_led.h"
#include "types.h"

#include <array>
#include <cmath>
#include <cstdint>
#include <deque>
#include <string>

#ifndef AQUALIGHT_FW_VERSION
#define AQUALIGHT_FW_VERSION "dev"
#endif
#ifndef AQUALIGHT_HW_VERSION
#define AQUALIGHT_HW_VERSION "brain-revA"
#endif

namespace aq {

/** Hardware / OS services the controller needs. */
class Platform {
public:
	virtual ~Platform() = default;
	/** Set the system clock (UTC) and write the RTC. */
	virtual void setClock(int64_t epochUtc) = 0;
	/** Apply a POSIX TZ string to the system (localtime). */
	virtual void applyTimezone(const std::string &tz) = 0;
	/** Local seconds after midnight for a UTC epoch, using the applied TZ. */
	virtual int32_t localTod(int64_t epochUtc) = 0;
	/** Save station credentials and reboot into station mode (deferred). */
	virtual void setWifi(const std::string &ssid, const std::string &pass) = 0;
	/** Forget station credentials and start the setup AP. */
	virtual void forgetWifi() = 0;
	/** Reboot soon (after the current response is sent). */
	virtual void requestReboot() = 0;
};

struct NetStatus {
	std::string id = "al-000000000000";
	std::string mac = "00:00:00:00:00:00";
	std::string ip = "0.0.0.0";
	std::string host = "aqualight-000000";
	NetMode mode = NetMode::None;
	bool hasRssi = false;
	int rssi = 0;
	bool ble = false;      // BLE stack up
	WifiState wifi = WifiState::Off;
	int bleClients = 0;
	int apClients = 0;
};

struct ApiResponse {
	int status = 200;
	std::string body;
};

struct DeviceEvent {
	std::string event; // button | schedule | config | thermal | module | radio | drive
	std::string detail;
};

/** Chunked upload ("put" client message, BLE). */
struct ChunkUpload {
	std::string path;
	std::string body;
	int nextSeq = 0;
	bool active = false;
};

class Controller {
public:
	static constexpr uint32_t IDENTIFY_BLINK_MS = 400; // on 400 ms, off 400 ms, 3 times
	static constexpr int IDENTIFY_BLINKS = 3;
	static constexpr uint32_t STATE_SAVE_DELAY_MS = 5000;
	static constexpr size_t MAX_EVENTS = 16;

	explicit Controller(Platform &platform);

	// ------------------------------------------------------------ persistence (boot / save)
	/** Load from JSON file contents; invalid or empty input keeps the defaults. Returns true if used. */
	bool loadConfig(const char *json, size_t len);
	bool loadSchedule(const char *json, size_t len);
	bool loadState(const char *json, size_t len);
	bool loadScenes(const char *json, size_t len);
	std::string scenesJson() const;
	std::string configJson() const;
	std::string scheduleJson() const;
	std::string persistedStateJson() const;

	// ------------------------------------------------------------ API
	/** HTTP-style request (also used by chunked BLE uploads). path = "/api/...". */
	ApiResponse handle(const std::string &method, const std::string &path, const char *body, size_t len,
	                   uint64_t nowMs);
	/**
	 * One WebSocket / BLE client message. Returns the ack JSON (empty for messages without an ack).
	 * For "subscribe" messages subscribeHz is set (0..20) and subscribeAwake to the awake flag
	 * (false when absent); for other messages both are left unchanged.
	 */
	std::string handleClientMsg(const char *json, size_t len, uint64_t nowMs, int *subscribeHz = nullptr,
	                            bool *subscribeAwake = nullptr);
	void panel(PanelAction action, uint64_t nowMs);

	std::string stateJson() const;
	std::string infoJson() const;
	/**
	 * Compact state for the BLE state characteristic (fits one 512-byte attribute).
	 * includeTod = false leaves out "tod" (to detect real changes).
	 */
	std::string compactStateJson(bool includeTod = true) const;
	/** RadioStatus from the policy output + net status. */
	RadioStatus radioStatus() const;
	std::string radioJson() const;
	/** Apply a radio request (wake / hotspot / sleep) now. */
	void radioRequest(const RadioRequest &req, uint64_t nowMs, WakeReason reason = WakeReason::App);
	/**
	 * Increments on every state change by the app or the panel and on schedule / config / scenes
	 * saves (WebSocket hz 0 pushes). Internal: not advertised.
	 */
	uint16_t changeSeq() const { return changeSeq_; }

	// ------------------------------------------------------------ runtime (main loop)
	/** Update the clock status (called before each tick). epoch = system UTC seconds. */
	void updateClock(int64_t epochUtc, bool valid, TimeSource source);
	/** Schedule tick (every cfg.tickMs, or when tickPending()). */
	void tick(uint64_t nowMs);
	/** Render one frame: engine frame + outputs (+ identify override). */
	void frame(uint64_t nowMs, double dtMs, double tSec);
	/** Module presence / temperature (from the HAL). */
	void setModule(int index, bool present, bool hasTemp, float tempC);
	/** Rev F: TPS55289 found on this module (false = rev E fixed supply). A change resets the drive control. */
	void setModuleRegulated(int index, bool regulated);
	/**
	 * Rev F drive control step for one regulated module (every DRIVE_POLL_MS): updates the telemetry in
	 * modules[index].power, pushes "drive" events on fault changes, returns what to write to the TPS55289.
	 */
	DriveCommand driveUpdate(int index, const DriveReading &r, uint64_t nowMs);
	/** Hottest present module, NaN if none reports a temperature. */
	double maxTempC() const;
	bool anyModule() const;
	int moduleCount() const;

	/** 12-bit value per global channel (64), valid after frame(). */
	const std::vector<uint16_t> &pwm() const { return out_.pwm; }
	const OutputResult &outputs() const { return out_; }
	bool thermalLimited() const { return thermalLimited_; }
	bool identifyActive(uint64_t nowMs) const;

	// ------------------------------------------------------------ flags for the main loop
	bool tickPending() const { return tickPending_; }
	bool configDirty = false;    // save config.json
	bool scheduleDirty = false;  // save schedule.json
	bool hardwareDirty = false;  // pwmHz / i2cHz changed: reconfigure the bus + PCA9685s
	bool ntpDirty = false;       // tz / ntpServer changed: restart SNTP
	bool scenesDirty = false;    // save scenes.json
	bool stateDirty = false;     // save state.json once STATE_SAVE_DELAY_MS passed since stateChangedMs
	uint64_t stateChangedMs = 0;
	bool stateSaveDue(uint64_t nowMs) const { return stateDirty && nowMs - stateChangedMs >= STATE_SAVE_DELAY_MS; }

	std::deque<DeviceEvent> events; // drained by the WebSocket layer
	void pushEvent(const char *event, const std::string &detail);

	// ------------------------------------------------------------ public state
	DeviceConfig cfg;
	Schedule schedule;
	Engine engine;
	TimeInfo time;
	std::vector<Scene> scenes;
	int sceneIndex = -1; // stored scene shown in static mode, -1 = custom static colors
	ChangeSource lastChange = ChangeSource::Boot;
	std::array<ModuleInfo, MAX_MODULES> modules{};
	std::array<DriveControl, MAX_MODULES> drives{};
	NetStatus net;
	uint32_t uptimeS = 0;
	RadioPolicy radio; // main.cpp feeds the inputs and applies the output

private:
	Platform &platform_;
	OutputResult out_;
	bool tickPending_ = true;
	bool thermalLimited_ = false;
	bool identifyRunning_ = false;
	uint64_t identifyStartMs_ = 0;
	ChunkUpload upload_;
	uint16_t changeSeq_ = 0;

	void bumpChange() { changeSeq_++; }

	/** Apply a patch (scene selection first, then the engine patch) and record who changed it. */
	void applyPatch(const StatePatch &p, uint64_t nowMs, ChangeSource src);
	/** Empty if the patch can be applied, else an error message (e.g. unknown scene index). */
	std::string checkPatch(const StatePatch &p) const;
	void selectScene(int index, uint64_t nowMs);
	ApiResponse putScenes(JsonVariantConst body, uint64_t nowMs);
	void markStateChanged(uint64_t nowMs);
	void setTimeFromApi(int64_t epoch, bool hasTz, const std::string &tz);
	ApiResponse putConfig(JsonVariantConst body, uint64_t nowMs);
	ApiResponse putSchedule(JsonDocument &body, uint64_t nowMs);
	ApiResponse error(int status, const std::string &msg) const;
	ApiResponse ok() const;
	std::string timeJson() const;
	void buildState(JsonObject o) const;
	void buildInfo(JsonObject o) const;
};

/** Built-in scenes for the default panel (Daylight, Actinic, Sunset, Moonlight). */
std::vector<Scene> defaultScenes();

/** Serialize a JsonDocument to std::string. */
std::string toJson(const JsonDocument &doc);

} // namespace aq
