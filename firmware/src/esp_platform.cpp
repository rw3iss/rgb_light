#include "esp_platform.h"

#include "core/timeutil.h"
#include "hal/sensors.h"

#include <Arduino.h>
#include <esp_sntp.h>
#include <sys/time.h>
#include <time.h>

namespace aq {

namespace {
std::atomic<bool> g_ntpSynced{false};
void onNtpSync(struct timeval *) { g_ntpSynced = true; }
uint64_t nowMs() { return (uint64_t)(esp_timer_get_time() / 1000); }
} // namespace

void EspPlatform::beginClock(const std::string &tz) {
	applyTimezone(tz);
	rtcPresent_ = pcf8563::begin();
	int64_t epoch = 0;
	bool ok = false;
	if (rtcPresent_ && pcf8563::read(epoch, ok) && ok) {
		timeval tv{(time_t)epoch, 0};
		settimeofday(&tv, nullptr);
		valid_ = true;
		source_ = TimeSource::Rtc;
		Serial.printf("[time] RTC %lld\n", (long long)epoch);
	} else {
		Serial.printf("[time] RTC %s, time not set\n", rtcPresent_ ? "invalid (VL)" : "missing");
	}
}

void EspPlatform::startNtp(const std::string &tz, const std::string &server) {
	if (esp_sntp_enabled()) esp_sntp_stop();
	sntp_set_time_sync_notification_cb(onNtpSync);
	configTzTime(tz.c_str(), server.c_str());
	Serial.printf("[time] SNTP %s\n", server.c_str());
}

void EspPlatform::stopNtp() {
	if (esp_sntp_enabled()) esp_sntp_stop();
}

void EspPlatform::loop(uint64_t) {
	if (!g_ntpSynced.exchange(false)) return;
	const int64_t epoch = epochNow();
	if (epoch < MIN_VALID_EPOCH) return;
	ntpSyncEdge_ = true;
	valid_ = true;
	source_ = TimeSource::Ntp;
	if (rtcPresent_) pcf8563::write(epoch);
	Serial.printf("[time] NTP sync %lld\n", (long long)epoch);
}

int64_t EspPlatform::epochNow() const {
	timeval tv;
	gettimeofday(&tv, nullptr);
	return (int64_t)tv.tv_sec;
}

void EspPlatform::setClock(int64_t epochUtc) {
	timeval tv{(time_t)epochUtc, 0};
	settimeofday(&tv, nullptr);
	if (rtcPresent_) pcf8563::write(epochUtc);
	valid_ = true;
	source_ = TimeSource::Api;
}

void EspPlatform::applyTimezone(const std::string &tz) {
	setenv("TZ", tz.c_str(), 1);
	tzset();
}

int32_t EspPlatform::localTod(int64_t epochUtc) {
	const time_t t = (time_t)epochUtc;
	struct tm lt;
	localtime_r(&t, &lt);
	return lt.tm_hour * 3600 + lt.tm_min * 60 + lt.tm_sec;
}

void EspPlatform::setWifi(const std::string &ssid, const std::string &pass) {
	wifi_.saveCredentials(ssid, pass);
	requestReboot();
}

void EspPlatform::requestReboot() { rebootAtMs_ = nowMs() + 800; }

} // namespace aq
