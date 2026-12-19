#include "radio_policy.h"

#include <algorithm>

namespace aq {

const char *toString(WifiTarget t) {
	switch (t) {
	case WifiTarget::Off: return "off";
	case WifiTarget::Station: return "station";
	case WifiTarget::StationAndHotspot: return "station+hotspot";
	case WifiTarget::Hotspot: return "hotspot";
	}
	return "off";
}

void RadioPolicy::begin(const RadioConfig &cfg, uint64_t nowMs) {
	cfg_ = cfg;
	bootMs_ = nowMs;
	bootActive_ = true;
	windowUntil_ = hotspotUntil_ = bleUntil_ = 0;
	windowReason_ = WakeReason::None;
	syncActive_ = false;
	fallback_ = false;
	scheduleSync(nowMs);
	refresh(nowMs);
}

void RadioPolicy::setConfig(const RadioConfig &cfg, uint64_t nowMs) {
	const bool syncChanged = cfg.syncH != cfg_.syncH;
	cfg_ = cfg;
	if (syncChanged) scheduleSync(nowMs);
	refresh(nowMs);
}

void RadioPolicy::scheduleSync(uint64_t nowMs) {
	nextSyncMs_ = cfg_.syncH > 0 ? nowMs + (uint64_t)cfg_.syncH * 3600000ull : 0;
}

uint64_t RadioPolicy::bootEnd() const {
	const uint64_t awake = bootMs_ + minutes(0);
	return in_.timeValid ? awake : std::max(awake, bootMs_ + BOOT_TIME_WAIT_MS);
}

bool RadioPolicy::bootAwake(uint64_t nowMs) const { return bootActive_ && nowMs < bootEnd(); }

void RadioPolicy::wake(uint64_t nowMs, int min, WakeReason reason, bool ble) {
	const uint64_t until = nowMs + minutes(min);
	windowUntil_ = std::max(windowUntil_, until);
	windowReason_ = reason;
	if (ble) bleUntil_ = std::max(bleUntil_, until);
}

void RadioPolicy::hotspot(uint64_t nowMs, int min, WakeReason reason) {
	const uint64_t until = nowMs + minutes(min);
	hotspotUntil_ = until;
	windowUntil_ = std::max(windowUntil_, until);
	windowReason_ = reason;
}

void RadioPolicy::sleep(uint64_t nowMs) {
	windowUntil_ = hotspotUntil_ = bleUntil_ = 0;
	windowReason_ = WakeReason::None;
	bootActive_ = false;
	syncActive_ = false;
	fallback_ = false;
}

void RadioPolicy::activity(uint64_t nowMs) {
	if (out_.wifi == WifiTarget::Off && bleUntil_ <= nowMs) return; // asleep: activity does not wake
	const uint64_t until = nowMs + minutes(0);
	if (out_.wifi != WifiTarget::Off) {
		windowUntil_ = std::max(windowUntil_, until);
		if (windowReason_ == WakeReason::None) windowReason_ = WakeReason::App;
		if (hotspotUntil_ > nowMs) hotspotUntil_ = std::max(hotspotUntil_, until);
	}
	if (bleUntil_ > nowMs) bleUntil_ = std::max(bleUntil_, until);
}

void RadioPolicy::timeSynced(uint64_t nowMs) {
	if (syncActive_) syncUntil_ = std::min(syncUntil_, nowMs + SYNC_AFTER_TIME_MS);
}

const RadioOutput &RadioPolicy::update(uint64_t nowMs, const RadioInputs &in) {
	in_ = in;

	// expire windows
	if (bootActive_ && !bootAwake(nowMs)) bootActive_ = false;
	if (nextSyncMs_ && nowMs >= nextSyncMs_) {
		syncActive_ = true;
		syncUntil_ = nowMs + SYNC_MAX_MS;
		scheduleSync(nowMs);
	}
	if (syncActive_ && nowMs >= syncUntil_) syncActive_ = false;
	if (windowUntil_ && nowMs >= windowUntil_) {
		windowUntil_ = 0;
		windowReason_ = WakeReason::None;
	}
	if (hotspotUntil_ && nowMs >= hotspotUntil_) hotspotUntil_ = 0;
	if (bleUntil_ && nowMs >= bleUntil_) bleUntil_ = 0;

	const bool always = cfg_.mode == RadioMode::Wifi;
	const bool peers = in.wifi == WifiState::Host && in.apClients > 0;
	const bool interactive = always || bootActive_ || windowAwake(nowMs) || hotspotAwake(nowMs);
	const bool awake = interactive || syncActive_ || peers;

	// awake-holding clients restart the window (and the hotspot) while they stay connected
	if (awake && in.awakeClients > 0) {
		const uint64_t until = nowMs + minutes(0);
		windowUntil_ = std::max(windowUntil_, until);
		if (windowReason_ == WakeReason::None) windowReason_ = WakeReason::App;
		if (hotspotAwake(nowMs)) hotspotUntil_ = std::max(hotspotUntil_, until);
	}

	RadioOutput o;
	if (always) o.wake = WakeReason::Always;
	else if (windowAwake(nowMs) || hotspotAwake(nowMs)) o.wake = windowReason_ != WakeReason::None ? windowReason_ : WakeReason::App;
	else if (bootActive_) o.wake = WakeReason::Boot;
	else if (peers) o.wake = WakeReason::Peers;
	else if (syncActive_) o.wake = WakeReason::Sync;

	// Wi-Fi target
	const bool home = cfg_.network == NetworkMode::Home;
	if (!awake) {
		o.wifi = WifiTarget::Off;
		fallback_ = false;
	} else if (hotspotAwake(nowMs)) {
		o.wifi = home && in.hasCredentials ? WifiTarget::StationAndHotspot : WifiTarget::Hotspot;
	} else if (!home) {
		o.wifi = WifiTarget::Station; // shared: join or host (wifi_manager)
	} else {
		const bool autoHotspot = cfg_.hotspot == HotspotMode::Auto && interactive;
		if (!in.hasCredentials) {
			fallback_ = false;
			o.wifi = autoHotspot ? WifiTarget::Hotspot : WifiTarget::Off; // nothing to join
		} else {
			// hotspot auto: station not joined in 20 s -> hotspot until it joins (only for interactive
			// wakes: a background sync check-in never opens it)
			if (in.staConnected) fallback_ = false;
			else if (autoHotspot && in.staDownMs >= STA_FALLBACK_MS) fallback_ = true;
			o.wifi = fallback_ && autoHotspot ? WifiTarget::StationAndHotspot : WifiTarget::Station;
		}
	}

	o.ble = cfg_.mode == RadioMode::Ble || bleUntil_ > nowMs;
	o.fastAdvertising = bleUntil_ > nowMs;

	if (always || !awake || peers) {
		o.sleepInS = -1;
	} else {
		uint64_t end = std::max(windowUntil_, hotspotUntil_);
		if (bootActive_) end = std::max(end, bootEnd());
		if (syncActive_) end = std::max(end, syncUntil_);
		o.sleepInS = end > nowMs ? (int32_t)((end - nowMs + 999) / 1000) : 0;
	}
	out_ = o;
	return out_;
}

} // namespace aq
