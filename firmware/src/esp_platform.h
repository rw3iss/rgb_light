// ESP32 implementation of aq::Platform: system clock + PCF8563 RTC + SNTP, TZ, Wi-Fi, reboot.
#pragma once

#include "core/controller.h"
#include "net/wifi_manager.h"

#include <atomic>

namespace aq {

class EspPlatform : public Platform {
public:
	explicit EspPlatform(WifiManager &wifi) : wifi_(wifi) {}

	/** Boot: read the RTC into the system clock. */
	void beginClock(const std::string &tz);
	/** (Re)start SNTP with the configured server + TZ (call when the station connects or the config changes). */
	void startNtp(const std::string &tz, const std::string &server);
	void stopNtp();
	/** Main loop: pick up SNTP sync events (writes the RTC). */
	void loop(uint64_t nowMs);
	/** True once after each SNTP sync (radio policy: end the sync check-in). */
	bool takeNtpSyncEdge() {
		const bool e = ntpSyncEdge_;
		ntpSyncEdge_ = false;
		return e;
	}

	bool clockValid() const { return valid_; }
	TimeSource clockSource() const { return source_; }
	int64_t epochNow() const;
	bool rtcPresent() const { return rtcPresent_; }

	bool rebootDue(uint64_t nowMs) const { return rebootAtMs_ != 0 && nowMs >= rebootAtMs_; }
	bool takeForgetWifi() { return forgetWifi_.exchange(false); }

	// Platform
	void setClock(int64_t epochUtc) override;
	void applyTimezone(const std::string &tz) override;
	int32_t localTod(int64_t epochUtc) override;
	void setWifi(const std::string &ssid, const std::string &pass) override;
	void forgetWifi() override { forgetWifi_ = true; }
	void requestReboot() override;

private:
	WifiManager &wifi_;
	bool valid_ = false;
	TimeSource source_ = TimeSource::None;
	bool rtcPresent_ = false;
	uint64_t rebootAtMs_ = 0;
	bool ntpSyncEdge_ = false;
	std::atomic<bool> forgetWifi_{false};
};

} // namespace aq
