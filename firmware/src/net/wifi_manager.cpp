#include "wifi_manager.h"

#include <Arduino.h>
#include <AsyncUDP.h>
#include <DNSServer.h>
#include <ESPmDNS.h>
#include <Preferences.h>
#include <WiFi.h>
#include <esp_mac.h>

#include <cstring>

namespace aq {

namespace {

constexpr uint32_t STA_RETRY_MS = 30000;          // home station retry while the hotspot is up (no AP stations)
constexpr uint32_t SHARED_JOIN_TIMEOUT_MS = 20000; // shared: join attempt / lost host -> rescan
constexpr uint32_t SHARED_SCAN_TIMEOUT_MS = 15000;
constexpr uint32_t SHARED_RESCAN_MS = 60000;       // host: look for a host with a lower BSSID
constexpr const char *PREFS_NS = "aqualight";

DNSServer g_dns;
AsyncUDP g_udp;

/** Lowest BSSID among the scan results named `ssid`, excluding `self` (may be null). */
int findHost(int16_t n, const std::string &ssid, const uint8_t *self) {
	int best = -1;
	uint8_t bestId[6] = {};
	for (int16_t i = 0; i < n; i++) {
		if (WiFi.SSID(i) != ssid.c_str()) continue;
		const uint8_t *b = WiFi.BSSID(i);
		if (!b || (self && memcmp(b, self, 6) == 0)) continue;
		if (best < 0 || memcmp(b, bestId, 6) < 0) {
			best = i;
			memcpy(bestId, b, 6);
		}
	}
	return best;
}

} // namespace

DeviceIdentity readIdentity() {
	uint8_t m[6] = {};
	esp_read_mac(m, ESP_MAC_WIFI_STA);
	char buf[32];
	DeviceIdentity id;
	snprintf(buf, sizeof buf, "al-%02x%02x%02x%02x%02x%02x", m[0], m[1], m[2], m[3], m[4], m[5]);
	id.id = buf;
	snprintf(buf, sizeof buf, "%02X:%02X:%02X:%02X:%02X:%02X", m[0], m[1], m[2], m[3], m[4], m[5]);
	id.mac = buf;
	snprintf(buf, sizeof buf, "aqualight-%02x%02x%02x", m[3], m[4], m[5]);
	id.host = buf;
	snprintf(buf, sizeof buf, "AquaLight-%02X%02X%02X", m[3], m[4], m[5]);
	id.apName = buf;
	return id;
}

void WifiManager::begin(const DeviceIdentity &ident, const std::string &deviceName, InfoFn info) {
	ident_ = ident;
	name_ = deviceName;
	info_ = std::move(info);
	Preferences prefs;
	prefs.begin(PREFS_NS, true);
	ssid_ = prefs.getString("ssid", "").c_str();
	pass_ = prefs.getString("pass", "").c_str();
	prefs.end();

	Network.begin(); // lwIP + netifs, so the web server and UDP can bind while Wi-Fi is off
	WiFi.persistent(false);
	WiFi.setHostname(ident_.host.c_str());
	g_udp.onPacket([this](AsyncUDPPacket &packet) {
		static const size_t probeLen = strlen(UDP_DISCOVERY_PROBE);
		if (packet.length() < probeLen || memcmp(packet.data(), UDP_DISCOVERY_PROBE, probeLen) != 0) return;
		if (!info_) return;
		const std::string info = info_();
		packet.write((const uint8_t *)info.data(), info.size());
	});
	startDiscovery();
}

// ---------------------------------------------------------------- radio control
void WifiManager::setMode(int m) {
	const wifi_mode_t mode = (wifi_mode_t)m;
	if (!on_ && mode == WIFI_OFF) return;
	const bool starting = !on_;
	if (WiFi.getMode() != mode) WiFi.mode(mode);
	on_ = true;
	WiFi.setTxPower(plan_.lowTx ? WIFI_POWER_8_5dBm : WIFI_POWER_19_5dBm);
	WiFi.setSleep(mode == WIFI_STA); // modem sleep: station only (not allowed with the AP)
	if (starting) {
		Serial.println("[wifi] on");
		startMdns();
		startDiscovery();
	}
}

void WifiManager::stopAll() {
	if (!on_) return;
	if (hotspot_) g_dns.stop();
	stopMdns();
	WiFi.scanDelete();
	WiFi.mode(WIFI_OFF);
	on_ = staOn_ = hotspot_ = hosting_ = false;
	wasConnected_ = false;
	shared_ = Shared::Idle;
	Serial.println("[wifi] off");
}

void WifiManager::startHomeStation(uint64_t nowMs) {
	if (!hasCredentials()) return;
	Serial.printf("[wifi] connecting to \"%s\"\n", ssid_.c_str());
	WiFi.setAutoReconnect(true);
	WiFi.begin(ssid_.c_str(), pass_.c_str());
	staOn_ = true;
	staDownSince_ = lastRetryMs_ = nowMs;
}

void WifiManager::stopStation() {
	if (staOn_ || shared_ != Shared::Idle) WiFi.disconnect(false);
	WiFi.scanDelete();
	staOn_ = false;
	if (shared_ != Shared::Hosting && shared_ != Shared::HostScanning) shared_ = Shared::Idle;
	wasConnected_ = false;
}

void WifiManager::openHotspot() {
	WiFi.softAP(ident_.apName.c_str());
	g_dns.setErrorReplyCode(DNSReplyCode::NoError);
	g_dns.start(53, "*", WiFi.softAPIP());
	hotspot_ = true;
	Serial.printf("[wifi] hotspot \"%s\" at %s\n", ident_.apName.c_str(), WiFi.softAPIP().toString().c_str());
}

void WifiManager::closeAp() {
	if (!hotspot_ && !hosting_) return;
	if (hotspot_) g_dns.stop();
	WiFi.softAPdisconnect(false);
	Serial.printf("[wifi] %s closed\n", hotspot_ ? "hotspot" : "shared host");
	hotspot_ = hosting_ = false;
	if (shared_ == Shared::Hosting || shared_ == Shared::HostScanning) shared_ = Shared::Idle;
}

void WifiManager::apply(const WifiPlan &plan, uint64_t nowMs) {
	if (plan == plan_ && (plan.target == WifiTarget::Off) == !on_) return;
	const WifiPlan prev = plan_;
	plan_ = plan;
	const bool netChanged = prev.network != plan.network || prev.sharedSsid != plan.sharedSsid ||
	                        prev.sharedPass != plan.sharedPass;
	const bool home = plan.network == NetworkMode::Home;
	Serial.printf("[wifi] -> %s (%s)\n", toString(plan.target), home ? "home" : "shared");

	switch (plan.target) {
	case WifiTarget::Off: stopAll(); break;
	case WifiTarget::Hotspot:
		stopStation();
		if (hosting_) closeAp();
		setMode(WIFI_AP);
		if (!hotspot_) openHotspot();
		break;
	case WifiTarget::StationAndHotspot:
		if (hosting_ || shared_ != Shared::Idle) {
			closeAp();
			stopStation();
		}
		setMode(WIFI_AP_STA);
		if (!hotspot_) openHotspot();
		if (!staOn_ || netChanged) startHomeStation(nowMs);
		break;
	case WifiTarget::Station:
		if (hotspot_) closeAp();
		if (home) {
			if (hosting_ || shared_ != Shared::Idle) {
				closeAp();
				stopStation();
			}
			setMode(WIFI_STA);
			if (!staOn_ || netChanged) startHomeStation(nowMs);
		} else if (shared_ == Shared::Idle || netChanged || prev.target != WifiTarget::Station) {
			startShared(nowMs);
		}
		break;
	}
	if (on_ && prev.lowTx != plan.lowTx) WiFi.setTxPower(plan.lowTx ? WIFI_POWER_8_5dBm : WIFI_POWER_19_5dBm);
}

// ---------------------------------------------------------------- shared network
void WifiManager::startShared(uint64_t nowMs) {
	closeAp();
	if (staOn_) stopStation();
	setMode(WIFI_STA);
	WiFi.scanDelete();
	WiFi.scanNetworks(true);
	shared_ = Shared::Scanning;
	sharedSince_ = nowMs;
	Serial.printf("[wifi] shared: looking for \"%s\"\n", plan_.sharedSsid.c_str());
}

void WifiManager::joinShared(const uint8_t *bssid, int32_t channel, uint64_t nowMs) {
	uint8_t b[6];
	memcpy(b, bssid, 6);
	WiFi.scanDelete();
	Serial.printf("[wifi] shared: joining %02X:%02X:%02X:%02X:%02X:%02X ch %d\n", b[0], b[1], b[2], b[3], b[4], b[5],
	              (int)channel);
	WiFi.setAutoReconnect(true);
	WiFi.begin(plan_.sharedSsid.c_str(), plan_.sharedPass.c_str(), channel, b);
	staOn_ = true;
	staDownSince_ = nowMs;
	shared_ = Shared::Joining;
	sharedSince_ = nowMs;
}

void WifiManager::startHosting(uint64_t nowMs) {
	setMode(WIFI_AP_STA); // the station side scans for other hosts
	WiFi.softAP(plan_.sharedSsid.c_str(), plan_.sharedPass.c_str()); // WPA2
	hosting_ = true;
	staOn_ = false;
	shared_ = Shared::Hosting;
	sharedSince_ = nowMs;
	Serial.printf("[wifi] shared: hosting \"%s\" at %s\n", plan_.sharedSsid.c_str(),
	              WiFi.softAPIP().toString().c_str());
}

void WifiManager::sharedLoop(uint64_t nowMs) {
	switch (shared_) {
	case Shared::Idle: break;
	case Shared::Scanning: {
		const int16_t n = WiFi.scanComplete();
		if (n == WIFI_SCAN_RUNNING) {
			if (nowMs - sharedSince_ < SHARED_SCAN_TIMEOUT_MS) break;
		}
		const int host = n > 0 ? findHost(n, plan_.sharedSsid, nullptr) : -1;
		if (host >= 0) joinShared(WiFi.BSSID(host), WiFi.channel(host), nowMs);
		else {
			WiFi.scanDelete();
			startHosting(nowMs);
		}
		break;
	}
	case Shared::Joining:
		if (staConnected()) {
			shared_ = Shared::Joined;
			Serial.println("[wifi] shared: joined");
		} else if (nowMs - sharedSince_ > SHARED_JOIN_TIMEOUT_MS) {
			startShared(nowMs);
		}
		break;
	case Shared::Joined:
		if (!staConnected() && nowMs - staDownSince_ > SHARED_JOIN_TIMEOUT_MS) startShared(nowMs); // host gone
		break;
	case Shared::Hosting:
		if (apStations() == 0 && nowMs - sharedSince_ >= SHARED_RESCAN_MS) {
			WiFi.scanDelete();
			WiFi.scanNetworks(true);
			shared_ = Shared::HostScanning;
			sharedSince_ = nowMs;
		}
		break;
	case Shared::HostScanning: {
		const int16_t n = WiFi.scanComplete();
		if (n == WIFI_SCAN_RUNNING && nowMs - sharedSince_ < SHARED_SCAN_TIMEOUT_MS) break;
		uint8_t self[6] = {};
		WiFi.softAPmacAddress(self);
		const int host = n > 0 ? findHost(n, plan_.sharedSsid, self) : -1;
		if (host >= 0 && memcmp(WiFi.BSSID(host), self, 6) < 0) {
			uint8_t b[6];
			memcpy(b, WiFi.BSSID(host), 6);
			const int32_t ch = WiFi.channel(host);
			Serial.println("[wifi] shared: another host has a lower BSSID, yielding");
			closeAp();
			setMode(WIFI_STA);
			joinShared(b, ch, nowMs);
		} else {
			WiFi.scanDelete();
			shared_ = Shared::Hosting;
			sharedSince_ = nowMs;
		}
		break;
	}
	}
}

// ---------------------------------------------------------------- mDNS / discovery
void WifiManager::startMdns() {
	if (mdnsStarted_) return;
	if (!MDNS.begin(ident_.host.c_str())) return;
	MDNS.addService("aqualight", "tcp", 80);
	MDNS.addService("http", "tcp", 80);
	MDNS.addServiceTxt("aqualight", "tcp", "id", ident_.id.c_str());
	MDNS.addServiceTxt("aqualight", "tcp", "fw", AQUALIGHT_FW_VERSION);
	MDNS.addServiceTxt("aqualight", "tcp", "model", "aqualight-brain");
	MDNS.addServiceTxt("aqualight", "tcp", "proto", "1");
	MDNS.addServiceTxt("aqualight", "tcp", "name", name_.c_str());
	mdnsStarted_ = true;
	Serial.printf("[mdns] %s.local\n", ident_.host.c_str());
}

void WifiManager::stopMdns() {
	if (!mdnsStarted_) return;
	MDNS.end();
	mdnsStarted_ = false;
}

void WifiManager::startDiscovery() {
	if (!g_udp.listen(UDP_DISCOVERY_PORT)) Serial.println("[udp] discovery listen failed");
}

// ---------------------------------------------------------------- loop / status
void WifiManager::loop(uint64_t nowMs) {
	if (!on_) return;
	if (hotspot_) g_dns.processNextRequest();
	const bool connected = staConnected();
	if (connected && !wasConnected_) {
		connectedEdge_ = true;
		Serial.printf("[wifi] connected, ip %s, rssi %d\n", WiFi.localIP().toString().c_str(), WiFi.RSSI());
	}
	if (!connected && wasConnected_) staDownSince_ = nowMs;
	wasConnected_ = connected;

	if (plan_.target == WifiTarget::Station && plan_.network == NetworkMode::Shared) {
		sharedLoop(nowMs);
	} else if (plan_.target == WifiTarget::StationAndHotspot && staOn_ && !connected && hotspot_ &&
	           nowMs - lastRetryMs_ > STA_RETRY_MS && WiFi.softAPgetStationNum() == 0) {
		lastRetryMs_ = nowMs; // the station retry hops channels: only while nobody uses the hotspot
		WiFi.begin(ssid_.c_str(), pass_.c_str());
	}
}

void WifiManager::saveCredentials(const std::string &ssid, const std::string &pass) {
	Preferences prefs;
	prefs.begin(PREFS_NS, false);
	prefs.putString("ssid", ssid.c_str());
	prefs.putString("pass", pass.c_str());
	prefs.end();
	ssid_ = ssid;
	pass_ = pass;
}

void WifiManager::forgetCredentials() {
	Preferences prefs;
	prefs.begin(PREFS_NS, false);
	prefs.remove("ssid");
	prefs.remove("pass");
	prefs.end();
	ssid_.clear();
	pass_.clear();
	if (staOn_ && plan_.network == NetworkMode::Home) {
		WiFi.disconnect(false, true);
		staOn_ = false;
		wasConnected_ = false;
	}
	plan_.target = WifiTarget::Off; // force the next apply() to rebuild
	plan_.network = NetworkMode::Home;
}

WifiState WifiManager::state() const {
	if (!on_) return WifiState::Off;
	if (hotspot_) return WifiState::Hotspot;
	if (hosting_) return WifiState::Host;
	if (staConnected()) return WifiState::Station;
	return WifiState::Connecting;
}

NetMode WifiManager::mode() const {
	switch (state()) {
	case WifiState::Station: return NetMode::Station;
	case WifiState::Hotspot:
	case WifiState::Host: return NetMode::AccessPoint;
	default: return NetMode::None;
	}
}

bool WifiManager::staConnected() const { return on_ && WiFi.status() == WL_CONNECTED; }

uint32_t WifiManager::staDownMs(uint64_t nowMs) const {
	if (!staOn_ || staConnected()) return 0;
	return (uint32_t)(nowMs - staDownSince_);
}

int WifiManager::apStations() const { return on_ && (hotspot_ || hosting_) ? WiFi.softAPgetStationNum() : 0; }

std::string WifiManager::ip() const {
	if (staConnected()) return WiFi.localIP().toString().c_str();
	if (hotspot_ || hosting_) return WiFi.softAPIP().toString().c_str();
	return "0.0.0.0";
}

int WifiManager::rssi() const { return staConnected() ? WiFi.RSSI() : 0; }

bool WifiManager::takeConnectedEdge() {
	const bool e = connectedEdge_;
	connectedEdge_ = false;
	return e;
}

} // namespace aq
