#include "wifi_manager.h"

#include "core/types.h"

#include <Arduino.h>
#include <AsyncUDP.h>
#include <DNSServer.h>
#include <ESPmDNS.h>
#include <Preferences.h>
#include <WiFi.h>
#include <esp_mac.h>

namespace aq {

namespace {

constexpr uint32_t STA_CONNECT_TIMEOUT_MS = 20000; // then open the setup AP (station keeps retrying)
constexpr uint32_t STA_RETRY_MS = 30000;
constexpr const char *PREFS_NS = "aqualight";

DNSServer g_dns;
AsyncUDP g_udp;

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

	WiFi.persistent(false);
	WiFi.setHostname(ident_.host.c_str());
	if (hasCredentials()) startSta();
	else startAp(false);
	startDiscovery();
}

void WifiManager::startSta() {
	Serial.printf("[wifi] connecting to \"%s\"\n", ssid_.c_str());
	WiFi.mode(apActive_ ? WIFI_AP_STA : WIFI_STA);
	WiFi.setAutoReconnect(true);
	WiFi.begin(ssid_.c_str(), pass_.c_str());
	staStartMs_ = millis();
	lastRetryMs_ = staStartMs_;
}

void WifiManager::startAp(bool keepSta) {
	WiFi.mode(keepSta ? WIFI_AP_STA : WIFI_AP);
	WiFi.softAP(ident_.apName.c_str());
	g_dns.setErrorReplyCode(DNSReplyCode::NoError);
	g_dns.start(53, "*", WiFi.softAPIP());
	apActive_ = true;
	Serial.printf("[wifi] setup AP \"%s\" at %s\n", ident_.apName.c_str(), WiFi.softAPIP().toString().c_str());
	startMdns();
}

void WifiManager::stopAp() {
	g_dns.stop();
	WiFi.softAPdisconnect(true);
	WiFi.mode(WIFI_STA);
	apActive_ = false;
	Serial.println("[wifi] setup AP closed");
}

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

void WifiManager::startDiscovery() {
	if (!g_udp.listen(UDP_DISCOVERY_PORT)) return;
	g_udp.onPacket([this](AsyncUDPPacket &packet) {
		static const size_t probeLen = strlen(UDP_DISCOVERY_PROBE);
		if (packet.length() < probeLen || memcmp(packet.data(), UDP_DISCOVERY_PROBE, probeLen) != 0) return;
		if (!info_) return;
		const std::string info = info_();
		packet.write((const uint8_t *)info.data(), info.size());
	});
}

void WifiManager::loop(uint64_t nowMs) {
	if (apActive_) g_dns.processNextRequest();
	const bool connected = staConnected();
	if (connected && !wasConnected_) {
		connectedEdge_ = true;
		Serial.printf("[wifi] connected, ip %s, rssi %d\n", WiFi.localIP().toString().c_str(), WiFi.RSSI());
		startMdns();
		if (apActive_) stopAp();
	}
	wasConnected_ = connected;
	if (!hasCredentials() || connected) return;
	// station configured but not connected
	if (!apActive_ && nowMs - staStartMs_ > STA_CONNECT_TIMEOUT_MS) startAp(true);
	if (apActive_ && nowMs - lastRetryMs_ > STA_RETRY_MS && WiFi.softAPgetStationNum() == 0) {
		lastRetryMs_ = nowMs;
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

void WifiManager::forgetAndStartAp() {
	Preferences prefs;
	prefs.begin(PREFS_NS, false);
	prefs.remove("ssid");
	prefs.remove("pass");
	prefs.end();
	ssid_.clear();
	pass_.clear();
	WiFi.disconnect(false, true);
	wasConnected_ = false;
	if (!apActive_) startAp(false);
	else WiFi.mode(WIFI_AP);
}

NetMode WifiManager::mode() const {
	if (staConnected()) return NetMode::Station;
	if (apActive_) return NetMode::AccessPoint;
	return NetMode::None;
}

bool WifiManager::staConnected() const { return WiFi.status() == WL_CONNECTED; }

std::string WifiManager::ip() const {
	if (staConnected()) return WiFi.localIP().toString().c_str();
	if (apActive_) return WiFi.softAPIP().toString().c_str();
	return "0.0.0.0";
}

int WifiManager::rssi() const { return WiFi.RSSI(); }

bool WifiManager::takeConnectedEdge() {
	const bool e = connectedEdge_;
	connectedEdge_ = false;
	return e;
}

} // namespace aq
