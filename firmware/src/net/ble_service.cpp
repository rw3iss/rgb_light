#include "ble_service.h"

#include "app_lock.h"
#include "core/controller.h"

#include <Arduino.h>
#include <NimBLEDevice.h>

#include <atomic>
#include <cstring>
#include <deque>
#include <mutex>
#include <set>

namespace aq {
namespace ble {

namespace {

constexpr const char *SERVICE_UUID = "6e0a0001-7a3b-4c8e-9f1d-a9c0ffee0001";
constexpr const char *CMD_UUID = "6e0a0002-7a3b-4c8e-9f1d-a9c0ffee0001";
constexpr const char *STATE_UUID = "6e0a0003-7a3b-4c8e-9f1d-a9c0ffee0001";
constexpr const char *INFO_UUID = "6e0a0004-7a3b-4c8e-9f1d-a9c0ffee0001";
constexpr uint32_t STATE_CHECK_MS = 1000; // notify on change, max 1 Hz
constexpr uint32_t INFO_REFRESH_MS = 5000;
constexpr uint32_t ADV_CHECK_MS = 1000;
constexpr uint16_t ADV_UNITS_PER_S = 1600; // 0.625 ms units
constexpr uint16_t ADV_INTERVAL_FAST = 160; // 100 ms (panel wake)
constexpr int8_t TX_LOW_DBM = -6;
constexpr int8_t TX_NORMAL_DBM = 3;
constexpr size_t MAX_QUEUED = 8;

Controller *g_ctl = nullptr;
NimBLEServer *g_server = nullptr;
NimBLEAdvertising *g_adv = nullptr;
NimBLECharacteristic *g_state = nullptr;
NimBLECharacteristic *g_info = nullptr;
std::string g_name;
uint64_t g_lastStateMs = 0;
uint64_t g_lastInfoMs = 0;
uint64_t g_lastAdvMs = 0;
std::string g_lastStateKey; // compact state without tod
bool g_advRunning = false;  // advertising on with g_advItvl
uint16_t g_advItvl = 0;
int g_txDbm = 127;          // applied BLE TX power (127 = not set yet)
std::atomic<bool> g_wantAdv{false};
std::atomic<uint16_t> g_wantItvl{ADV_UNITS_PER_S * 2};
std::atomic<int> g_wantTxDbm{TX_LOW_DBM};
std::set<uint16_t> g_subscribed; // connections subscribed to state notifications (g_queueMutex)
std::atomic<bool> g_restartAdv{false}; // a client disconnected / connected: re-check advertising

// cmd writes arrive in the NimBLE host task (small stack); they run in the main loop.
std::mutex g_queueMutex;
std::deque<std::string> g_queue;

class ServerCallbacks : public NimBLEServerCallbacks {
	void onConnect(NimBLEServer *server, NimBLEConnInfo &info) override {
		Serial.printf("[ble] connected %s\n", info.getAddress().toString().c_str());
		g_restartAdv = true; // advertising stops on connect: allow a second client
	}
	void onDisconnect(NimBLEServer *server, NimBLEConnInfo &info, int reason) override {
		Serial.printf("[ble] disconnected (reason %d)\n", reason);
		g_restartAdv = true;
		std::lock_guard<std::mutex> guard(g_queueMutex);
		g_subscribed.erase(info.getConnHandle());
	}
};

class StateCallbacks : public NimBLECharacteristicCallbacks {
	void onSubscribe(NimBLECharacteristic *chr, NimBLEConnInfo &info, uint16_t subValue) override {
		// subValue 0 = unsubscribed, 1 = notify, 2 = indicate, 3 = both
		std::lock_guard<std::mutex> guard(g_queueMutex);
		if (subValue) g_subscribed.insert(info.getConnHandle());
		else g_subscribed.erase(info.getConnHandle());
	}
};

class CmdCallbacks : public NimBLECharacteristicCallbacks {
	void onWrite(NimBLECharacteristic *chr, NimBLEConnInfo &info) override {
		std::string v = chr->getValue();
		if (v.empty()) return;
		std::lock_guard<std::mutex> guard(g_queueMutex);
		if (g_queue.size() >= MAX_QUEUED) g_queue.pop_front();
		g_queue.push_back(std::move(v));
	}
};

ServerCallbacks g_serverCallbacks;
CmdCallbacks g_cmdCallbacks;
StateCallbacks g_stateCallbacks;

void startAdv(uint16_t itvl) {
	g_adv->setMinInterval(itvl);
	g_adv->setMaxInterval(itvl);
	if (g_adv->start()) {
		g_advRunning = true;
		g_advItvl = itvl;
	}
}

void updateAdvertising(uint64_t nowMs) {
	const int tx = g_wantTxDbm;
	if (tx != g_txDbm && NimBLEDevice::setPower((int8_t)tx)) {
		g_txDbm = tx;
		Serial.printf("[ble] tx power %d dBm\n", tx);
	}
	const bool want = g_wantAdv;
	const uint16_t itvl = g_wantItvl;
	const bool restart = g_restartAdv.exchange(false);
	if (!want) {
		if (g_advRunning || g_adv->isAdvertising()) {
			g_adv->stop();
			g_advRunning = false;
			Serial.println("[ble] advertising off");
		}
		return;
	}
	if (g_advRunning && itvl != g_advItvl) { // interval change needs a restart
		g_adv->stop();
		g_advRunning = false;
	}
	if (!g_advRunning || restart || (nowMs - g_lastAdvMs >= ADV_CHECK_MS && !g_adv->isAdvertising())) {
		g_lastAdvMs = nowMs;
		if (!g_adv->isAdvertising()) {
			const bool wasRunning = g_advRunning;
			startAdv(itvl);
			if (!wasRunning && g_advRunning) Serial.printf("[ble] advertising every %u ms\n", (unsigned)itvl * 5 / 8);
		} else {
			g_advRunning = true;
			g_advItvl = itvl;
		}
	}
}

} // namespace

void begin(const std::string &deviceName, Controller &ctl) {
	g_ctl = &ctl;
	g_name = deviceName;
	NimBLEDevice::init(deviceName);
	NimBLEDevice::setMTU(517);
	g_server = NimBLEDevice::createServer();
	g_server->setCallbacks(&g_serverCallbacks, false);
	g_server->advertiseOnDisconnect(false); // the radio policy decides
	NimBLEService *svc = g_server->createService(SERVICE_UUID);
	NimBLECharacteristic *cmd = svc->createCharacteristic(CMD_UUID, NIMBLE_PROPERTY::WRITE | NIMBLE_PROPERTY::WRITE_NR, 512);
	cmd->setCallbacks(&g_cmdCallbacks);
	g_state = svc->createCharacteristic(STATE_UUID, NIMBLE_PROPERTY::READ | NIMBLE_PROPERTY::NOTIFY, 512);
	g_state->setCallbacks(&g_stateCallbacks);
	g_info = svc->createCharacteristic(INFO_UUID, NIMBLE_PROPERTY::READ, 512);
	{
		Locked lock;
		g_info->setValue(g_ctl->infoJson());
		g_state->setValue(g_ctl->compactStateJson());
		g_lastStateKey = g_ctl->compactStateJson(false);
	}
	g_adv = NimBLEDevice::getAdvertising();
	// flags + 128-bit service UUID only: the advertisement carries no status
	NimBLEAdvertisementData adv;
	adv.setFlags(BLE_HS_ADV_F_DISC_GEN | BLE_HS_ADV_F_BREDR_UNSUP);
	adv.addServiceUUID(NimBLEUUID(SERVICE_UUID));
	g_adv->setAdvertisementData(adv);
	NimBLEAdvertisementData scan;
	scan.setName(deviceName);
	g_adv->setScanResponseData(scan);
	g_adv->enableScanResponse(true); // start() re-sends the stored payload + scan response
	Serial.printf("[ble] ready as %s\n", deviceName.c_str());
}

void setAdvertising(bool on, bool fast, int intervalS, bool lowTx) {
	g_wantAdv = on;
	if (intervalS < 1) intervalS = 1;
	if (intervalS > 10) intervalS = 10;
	g_wantItvl = fast ? ADV_INTERVAL_FAST : (uint16_t)(intervalS * ADV_UNITS_PER_S);
	g_wantTxDbm = lowTx ? TX_LOW_DBM : TX_NORMAL_DBM;
}

bool advertising() { return g_adv && g_adv->isAdvertising(); }

void loop(uint64_t nowMs) {
	if (!g_server) return;
	for (;;) {
		std::string msg;
		{
			std::lock_guard<std::mutex> guard(g_queueMutex);
			if (g_queue.empty()) break;
			msg = std::move(g_queue.front());
			g_queue.pop_front();
		}
		std::string ack;
		{
			Locked lock;
			ack = g_ctl->handleClientMsg(msg.data(), msg.size(), nowMs); // counts as radio activity
		}
		Serial.printf("[ble] cmd -> %s\n", ack.c_str());
	}

	const size_t clients = g_server->getConnectedCount();
	size_t subscribed;
	{
		std::lock_guard<std::mutex> guard(g_queueMutex);
		subscribed = g_subscribed.size();
	}
	std::string state, key, info;
	// refresh the readable value while connected; notify only subscribed clients
	const bool checkState = clients > 0 && nowMs - g_lastStateMs >= STATE_CHECK_MS;
	const bool refreshInfo = clients > 0 && nowMs - g_lastInfoMs >= INFO_REFRESH_MS;
	{
		Locked lock;
		if (checkState) {
			key = g_ctl->compactStateJson(false);
			state = g_ctl->compactStateJson();
		}
		if (refreshInfo) info = g_ctl->infoJson();
	}

	if (refreshInfo) {
		g_lastInfoMs = nowMs;
		g_info->setValue(info);
	}
	if (checkState) {
		g_lastStateMs = nowMs;
		g_state->setValue(state); // keeps "tod" fresh for reads
		if (key != g_lastStateKey) {
			g_lastStateKey = key;
			if (subscribed > 0) g_state->notify();
		}
	}
	updateAdvertising(nowMs);
}

size_t connectedCount() { return g_server ? g_server->getConnectedCount() : 0; }

} // namespace ble
} // namespace aq
