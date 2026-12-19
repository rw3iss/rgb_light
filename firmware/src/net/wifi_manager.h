// Wi-Fi radio, driven by the radio policy (core/radio_policy): fully off, home station, shared network
// (join a tank that hosts sharedSsid, or host it), hotspot AP "AquaLight-XXXXXX" (open, captive DNS).
// Also mDNS (_aqualight._tcp) and the UDP discovery responder (port 41234), restarted on every wake.
#pragma once

#include "core/radio_policy.h"
#include "core/status_led.h"
#include "core/types.h"

#include <functional>
#include <string>

namespace aq {

struct DeviceIdentity {
	std::string id;     // al-3c71bf123456
	std::string mac;    // 3C:71:BF:12:34:56
	std::string host;   // aqualight-123456
	std::string apName; // AquaLight-123456 (hotspot SSID + BLE name)
};

DeviceIdentity readIdentity();

/** What the policy asks for + the network settings it needs. */
struct WifiPlan {
	WifiTarget target = WifiTarget::Off;
	NetworkMode network = NetworkMode::Home;
	std::string sharedSsid, sharedPass;
	bool lowTx = true;
	bool operator==(const WifiPlan &o) const {
		return target == o.target && network == o.network && sharedSsid == o.sharedSsid &&
		       sharedPass == o.sharedPass && lowTx == o.lowTx;
	}
	bool operator!=(const WifiPlan &o) const { return !(*this == o); }
};

class WifiManager {
public:
	/** Called (from the AsyncUDP task) to build the DeviceInfo JSON for discovery replies. */
	using InfoFn = std::function<std::string()>;

	/** Read the saved credentials. Wi-Fi stays off until apply() asks for it. */
	void begin(const DeviceIdentity &ident, const std::string &deviceName, InfoFn info);
	/** Bring the radio to `plan` (no-op when unchanged). Call every loop before loop(). */
	void apply(const WifiPlan &plan, uint64_t nowMs);
	void loop(uint64_t nowMs);

	bool hasCredentials() const { return !ssid_.empty(); }
	void saveCredentials(const std::string &ssid, const std::string &pass);
	/** Clear the home credentials (the policy then opens the hotspot). */
	void forgetCredentials();

	WifiState state() const;
	/** For LED_NET: station / AP (hotspot or host) / none (off or connecting). */
	NetMode mode() const;
	bool staConnected() const;
	/** ms the station has been trying without a connection (0 when connected or not trying). */
	uint32_t staDownMs(uint64_t nowMs) const;
	int apStations() const;
	std::string ip() const;
	int rssi() const;
	/** True once per new station connection (to (re)start SNTP). */
	bool takeConnectedEdge();

private:
	enum class Shared : uint8_t { Idle, Scanning, Joining, Joined, Hosting, HostScanning };

	DeviceIdentity ident_;
	InfoFn info_;
	std::string name_;
	std::string ssid_, pass_;
	WifiPlan plan_;
	bool on_ = false;       // Wi-Fi driver started
	bool staOn_ = false;    // station started (home) / shared join in progress
	bool hotspot_ = false;  // open hotspot AP up
	bool hosting_ = false;  // shared-network AP up
	bool mdnsStarted_ = false;
	bool wasConnected_ = false;
	bool connectedEdge_ = false;
	uint64_t staDownSince_ = 0;
	uint64_t lastRetryMs_ = 0;
	Shared shared_ = Shared::Idle;
	uint64_t sharedSince_ = 0; // phase start (join timeout / rescan timer)

	void setMode(int mode); // wifi_mode_t
	void stopAll();
	void startHomeStation(uint64_t nowMs);
	void stopStation();
	void openHotspot();
	void closeAp();
	void startShared(uint64_t nowMs);
	void startHosting(uint64_t nowMs);
	void sharedLoop(uint64_t nowMs);
	void joinShared(const uint8_t *bssid, int32_t channel, uint64_t nowMs);
	void startMdns();
	void stopMdns();
	void startDiscovery();
};

} // namespace aq
