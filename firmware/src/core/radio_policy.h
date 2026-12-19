// Radio policy (docs/PROTOCOL.md "Radio"): decides from the config, the clock and the requests
// whether Wi-Fi is off / joins the network / opens the hotspot, and whether BLE advertises.
// Pure C++ (no Arduino): main.cpp feeds the inputs each loop and applies the output.
//
//   mode ble   BLE advertises; Wi-Fi only inside a wake window
//   mode wifi  Wi-Fi always joined; BLE only during a panel wake
//   mode off   nothing outside a wake window (Wi-Fi) / panel wake (BLE)
//
// Wake windows: boot (awakeMin, and until the clock is valid, max 30 min), app request, panel
// gesture, sync check-in (every syncH h, until time sync + 30 s, max 2 min), peers (shared host
// with stations). Activity and awake-holding clients restart the window while Wi-Fi is up.
#pragma once

#include "types.h"

#include <cstdint>

namespace aq {

/** What the Wi-Fi radio should do. */
enum class WifiTarget : uint8_t {
	Off,
	Station,           // join the configured network (home, or shared: join / host)
	StationAndHotspot, // home station keeps trying + the hotspot AP (auto fallback / hotspot with credentials)
	Hotspot,           // hotspot AP only
};

const char *toString(WifiTarget t);

struct RadioInputs {
	bool timeValid = false;
	bool hasCredentials = false; // home network credentials saved
	bool staConnected = false;
	uint32_t staDownMs = 0;      // ms the station has been trying without a connection (0 when connected)
	WifiState wifi = WifiState::Off;
	int apClients = 0;           // stations on our AP (hotspot / host)
	int awakeClients = 0;        // WebSocket clients subscribed with awake: true
};

struct RadioOutput {
	WifiTarget wifi = WifiTarget::Off;
	bool ble = false;
	WakeReason wake = WakeReason::None;
	int32_t sleepInS = -1;
	bool fastAdvertising = false; // panel wake: a phone is probably looking for us right now
};

class RadioPolicy {
public:
	static constexpr uint32_t BOOT_TIME_WAIT_MS = 30u * 60 * 1000; // boot window max while the clock is invalid
	static constexpr uint32_t SYNC_MAX_MS = 2u * 60 * 1000;
	static constexpr uint32_t SYNC_AFTER_TIME_MS = 30u * 1000;
	static constexpr uint32_t STA_FALLBACK_MS = 20u * 1000; // hotspot auto: station not joined after this

	/** Boot: starts the boot window and the sync timer. */
	void begin(const RadioConfig &cfg, uint64_t nowMs);
	/** Config changed (PUT /api/config). Restarts the sync timer when syncH changed. */
	void setConfig(const RadioConfig &cfg, uint64_t nowMs);
	const RadioConfig &config() const { return cfg_; }

	/** Wake Wi-Fi for `min` minutes (0 = awakeMin); extends a window that is already open. ble = also BLE (panel). */
	void wake(uint64_t nowMs, int min, WakeReason reason, bool ble = false);
	/** Open the hotspot for `min` minutes (0 = awakeMin), any hotspot setting. */
	void hotspot(uint64_t nowMs, int min, WakeReason reason);
	/** Back to the idle policy now. */
	void sleep(uint64_t nowMs);
	/** Interactive request: restarts the awakeMin window if Wi-Fi is awake. Does not wake it. */
	void activity(uint64_t nowMs);
	/** SNTP synced the clock. */
	void timeSynced(uint64_t nowMs);

	/** Evaluate. Call every loop with fresh inputs. */
	const RadioOutput &update(uint64_t nowMs, const RadioInputs &in);
	/** Re-evaluate with the last inputs (after a request, so the reply shows the new state). */
	const RadioOutput &refresh(uint64_t nowMs) { return update(nowMs, in_); }
	const RadioOutput &output() const { return out_; }
	const RadioInputs &inputs() const { return in_; }

private:
	RadioConfig cfg_;
	RadioInputs in_;
	RadioOutput out_;
	uint64_t bootMs_ = 0;
	bool bootActive_ = false;
	uint64_t windowUntil_ = 0; // app / panel window (0 = none)
	WakeReason windowReason_ = WakeReason::None;
	uint64_t hotspotUntil_ = 0;
	uint64_t bleUntil_ = 0;    // panel wake: BLE on (modes wifi / off)
	uint64_t nextSyncMs_ = 0;  // 0 = never
	uint64_t syncUntil_ = 0;
	bool syncActive_ = false;
	bool fallback_ = false;    // hotspot auto latched for this wake session

	uint64_t minutes(int min) const { return (uint64_t)(min > 0 ? min : cfg_.awakeMin) * 60000ull; }
	void scheduleSync(uint64_t nowMs);
	bool bootAwake(uint64_t nowMs) const;
	uint64_t bootEnd() const;
	bool windowAwake(uint64_t nowMs) const { return windowUntil_ > nowMs; }
	bool hotspotAwake(uint64_t nowMs) const { return hotspotUntil_ > nowMs; }
};

} // namespace aq
