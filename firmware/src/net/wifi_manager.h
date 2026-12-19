// Wi-Fi: station with saved credentials, fallback setup AP "AquaLight-XXXXXX" (open, captive DNS),
// mDNS (_aqualight._tcp) and the UDP discovery responder (port 41234).
#pragma once

#include "core/status_led.h"

#include <functional>
#include <string>

namespace aq {

struct DeviceIdentity {
	std::string id;     // al-3c71bf123456
	std::string mac;    // 3C:71:BF:12:34:56
	std::string host;   // aqualight-123456
	std::string apName; // AquaLight-123456 (AP SSID + BLE name)
};

DeviceIdentity readIdentity();

class WifiManager {
public:
	/** Called (from the AsyncUDP task) to build the DeviceInfo JSON for discovery replies. */
	using InfoFn = std::function<std::string()>;

	void begin(const DeviceIdentity &ident, const std::string &deviceName, InfoFn info);
	void loop(uint64_t nowMs);

	bool hasCredentials() const { return !ssid_.empty(); }
	void saveCredentials(const std::string &ssid, const std::string &pass);
	/** Clear credentials and switch to the setup AP now (no reboot). */
	void forgetAndStartAp();

	NetMode mode() const;
	bool staConnected() const;
	std::string ip() const;
	int rssi() const;
	/** True once per new station connection (to (re)start SNTP). */
	bool takeConnectedEdge();

private:
	DeviceIdentity ident_;
	InfoFn info_;
	std::string name_;
	std::string ssid_, pass_;
	bool apActive_ = false;
	bool mdnsStarted_ = false;
	bool wasConnected_ = false;
	bool connectedEdge_ = false;
	uint64_t staStartMs_ = 0;
	uint64_t lastRetryMs_ = 0;

	void startSta();
	void startAp(bool keepSta);
	void stopAp();
	void startMdns();
	void startDiscovery();
};

} // namespace aq
