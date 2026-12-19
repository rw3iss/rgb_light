#include "ble_service.h"

#include "app_lock.h"
#include "core/controller.h"

#include <Arduino.h>
#include <NimBLEDevice.h>

#include <deque>
#include <mutex>

namespace aq {
namespace ble {

namespace {

constexpr const char *SERVICE_UUID = "6e0a0001-7a3b-4c8e-9f1d-a9c0ffee0001";
constexpr const char *CMD_UUID = "6e0a0002-7a3b-4c8e-9f1d-a9c0ffee0001";
constexpr const char *STATE_UUID = "6e0a0003-7a3b-4c8e-9f1d-a9c0ffee0001";
constexpr const char *INFO_UUID = "6e0a0004-7a3b-4c8e-9f1d-a9c0ffee0001";
constexpr uint32_t NOTIFY_MS = 1000;
constexpr uint32_t INFO_REFRESH_MS = 5000;
constexpr size_t MAX_QUEUED = 8;

Controller *g_ctl = nullptr;
NimBLEServer *g_server = nullptr;
NimBLECharacteristic *g_state = nullptr;
NimBLECharacteristic *g_info = nullptr;
uint64_t g_lastNotifyMs = 0;
uint64_t g_lastInfoMs = 0;

// cmd writes arrive in the NimBLE host task (small stack); they run in the main loop.
std::mutex g_queueMutex;
std::deque<std::string> g_queue;

class ServerCallbacks : public NimBLEServerCallbacks {
	void onConnect(NimBLEServer *server, NimBLEConnInfo &info) override {
		Serial.printf("[ble] connected %s\n", info.getAddress().toString().c_str());
		NimBLEDevice::startAdvertising(); // allow a second client
	}
	void onDisconnect(NimBLEServer *server, NimBLEConnInfo &info, int reason) override {
		Serial.printf("[ble] disconnected (reason %d)\n", reason);
		NimBLEDevice::startAdvertising();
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

} // namespace

void begin(const std::string &deviceName, Controller &ctl) {
	g_ctl = &ctl;
	NimBLEDevice::init(deviceName);
	NimBLEDevice::setMTU(517);
	g_server = NimBLEDevice::createServer();
	g_server->setCallbacks(&g_serverCallbacks, false);
	NimBLEService *svc = g_server->createService(SERVICE_UUID);
	NimBLECharacteristic *cmd = svc->createCharacteristic(CMD_UUID, NIMBLE_PROPERTY::WRITE | NIMBLE_PROPERTY::WRITE_NR, 512);
	cmd->setCallbacks(&g_cmdCallbacks);
	g_state = svc->createCharacteristic(STATE_UUID, NIMBLE_PROPERTY::READ | NIMBLE_PROPERTY::NOTIFY, 512);
	g_info = svc->createCharacteristic(INFO_UUID, NIMBLE_PROPERTY::READ, 512);
	{
		Locked lock;
		g_info->setValue(g_ctl->infoJson());
		g_state->setValue(g_ctl->compactStateJson());
	}
	NimBLEAdvertising *adv = NimBLEDevice::getAdvertising();
	adv->setName(deviceName);
	adv->addServiceUUID(SERVICE_UUID);
	adv->enableScanResponse(true);
	adv->start();
	Serial.printf("[ble] advertising as %s\n", deviceName.c_str());
}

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
			ack = g_ctl->handleClientMsg(msg.data(), msg.size(), nowMs);
		}
		Serial.printf("[ble] cmd -> %s\n", ack.c_str());
	}
	if (nowMs - g_lastInfoMs >= INFO_REFRESH_MS) {
		g_lastInfoMs = nowMs;
		Locked lock;
		g_info->setValue(g_ctl->infoJson());
	}
	if (nowMs - g_lastNotifyMs >= NOTIFY_MS) {
		g_lastNotifyMs = nowMs;
		std::string state;
		{
			Locked lock;
			state = g_ctl->compactStateJson();
		}
		g_state->setValue(state);
		if (g_server->getConnectedCount() > 0) g_state->notify();
	}
}

size_t connectedCount() { return g_server ? g_server->getConnectedCount() : 0; }

} // namespace ble
} // namespace aq
