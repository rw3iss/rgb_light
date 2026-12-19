#include "web_api.h"

#include "app_lock.h"
#include "core/controller.h"
#include "setup_page.h"

#include <Arduino.h>
#include <AsyncTCP.h>
#include <ESPAsyncWebServer.h>
#include <WiFi.h>

#include <map>
#include <string>

namespace aq {
namespace web {

namespace {

constexpr int DEFAULT_PUSH_HZ = 5;
constexpr uint32_t CLEANUP_MS = 1000;

AsyncWebServer g_server(80);
AsyncWebSocket g_ws("/ws");
Controller *g_ctl = nullptr;

struct WsClient {
	int hz = DEFAULT_PUSH_HZ; // 0 = push only after a change
	bool awake = false;       // holds Wi-Fi awake while connected
	uint16_t lastSeq = 0;     // controller change counter at the last push (hz 0)
	uint64_t lastPushMs = 0;
	std::string rx; // multi-frame message assembly
};
std::map<uint32_t, WsClient> g_clients; // guarded by AppLock
uint64_t g_lastCleanupMs = 0;

/** Request body buffer stored in request->_tempObject (freed by the library with free()). */
struct Body {
	size_t len;
	bool tooLarge;
	char data[1];
};

uint64_t nowMs() { return (uint64_t)(esp_timer_get_time() / 1000); }

void sendJson(AsyncWebServerRequest *req, const ApiResponse &r) {
	req->send(r.status, "application/json", String(r.body.c_str()));
}

void onApiBody(AsyncWebServerRequest *req, uint8_t *data, size_t len, size_t index, size_t total) {
	if (index == 0) {
		if (req->_tempObject) return;
		const bool tooLarge = total > MAX_BODY_BYTES;
		Body *b = (Body *)malloc(sizeof(Body) + (tooLarge ? 0 : total));
		if (!b) return;
		b->len = tooLarge ? 0 : total;
		b->tooLarge = tooLarge;
		req->_tempObject = b;
	}
	Body *b = (Body *)req->_tempObject;
	if (!b || b->tooLarge || index + len > b->len) return;
	memcpy(b->data + index, data, len);
}

void onApi(AsyncWebServerRequest *req) {
	if (req->method() == HTTP_OPTIONS) {
		req->send(204);
		return;
	}
	const Body *b = (const Body *)req->_tempObject;
	if (b && b->tooLarge) {
		req->send(413, "application/json", "{\"error\":\"body too large (max 32768 bytes)\"}");
		return;
	}
	ApiResponse r;
	{
		Locked lock;
		r = g_ctl->handle(req->methodToString(), req->url().c_str(), b ? b->data : nullptr, b ? b->len : 0, nowMs());
	}
	sendJson(req, r);
}

void sendTo(uint32_t id, const std::string &msg) {
	if (g_ws.availableForWrite(id)) g_ws.text(id, msg.c_str(), msg.size());
}

void handleWsMessage(AsyncWebSocketClient *client, const std::string &msg) {
	std::string ack;
	{
		Locked lock;
		int hz = -1;
		bool awake = false;
		ack = g_ctl->handleClientMsg(msg.data(), msg.size(), nowMs(), &hz, &awake);
		if (hz >= 0) {
			WsClient &c = g_clients[client->id()];
			c.hz = hz;
			c.awake = awake;
			c.lastSeq = g_ctl->changeSeq();
		}
	}
	if (!ack.empty()) client->text(ack.c_str(), ack.size());
}

void onWsEvent(AsyncWebSocket *server, AsyncWebSocketClient *client, AwsEventType type, void *arg, uint8_t *data,
               size_t len) {
	switch (type) {
	case WS_EVT_CONNECT: {
		std::string info;
		{
			Locked lock;
			WsClient c;
			c.lastSeq = g_ctl->changeSeq();
			g_clients[client->id()] = c;
			info = "{\"type\":\"info\",\"data\":" + g_ctl->infoJson() + "}";
		}
		client->text(info.c_str(), info.size());
		break;
	}
	case WS_EVT_DISCONNECT: {
		Locked lock;
		g_clients.erase(client->id());
		break;
	}
	case WS_EVT_DATA: {
		const AwsFrameInfo *info = (const AwsFrameInfo *)arg;
		if (info->opcode != WS_TEXT && info->message_opcode != WS_TEXT) return;
		if (info->final && info->index == 0 && info->len == len) { // whole message in one frame
			handleWsMessage(client, std::string((const char *)data, len));
			return;
		}
		std::string complete;
		{
			Locked lock;
			WsClient &c = g_clients[client->id()];
			if (info->num == 0 && info->index == 0) c.rx.clear();
			if (c.rx.size() + len > MAX_BODY_BYTES) {
				c.rx.clear();
				return;
			}
			c.rx.append((const char *)data, len);
			if (!(info->final && info->index + len == info->len)) return;
			complete.swap(c.rx);
		}
		handleWsMessage(client, complete);
		break;
	}
	default: break;
	}
}

} // namespace

void begin(Controller &ctl) {
	g_ctl = &ctl;
	DefaultHeaders::Instance().addHeader("Access-Control-Allow-Origin", "*");
	DefaultHeaders::Instance().addHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
	DefaultHeaders::Instance().addHeader("Access-Control-Allow-Headers", "Content-Type");

	static const char *const apiPaths[] = {"/api/info",     "/api/state",  "/api/config", "/api/schedule",
	                                       "/api/time",     "/api/wifi",   "/api/identify", "/api/reboot",
	                                       "/api/scenes",   "/api/radio"};
	for (const char *path : apiPaths) g_server.on(path, HTTP_ANY, onApi, nullptr, onApiBody);

	g_server.on("/", HTTP_GET, [](AsyncWebServerRequest *req) {
		{
			Locked lock;
			g_ctl->radio.activity(nowMs()); // someone is using the setup page
		}
		req->send(200, "text/html", SETUP_PAGE_HTML);
	});

	g_server.onNotFound([](AsyncWebServerRequest *req) {
		if (req->method() == HTTP_OPTIONS) {
			req->send(204);
			return;
		}
		if (req->url().startsWith("/api/")) {
			req->send(404, "application/json", "{\"error\":\"not found\"}");
			return;
		}
		// captive portal: send every other host / path to the setup page while the AP is up
		if (WiFi.getMode() & WIFI_AP) {
			req->redirect("http://" + WiFi.softAPIP().toString() + "/");
			return;
		}
		req->send(404, "application/json", "{\"error\":\"not found\"}");
	});

	g_ws.onEvent(onWsEvent);
	g_server.addHandler(&g_ws);
	g_server.begin();
}

void broadcastEvent(const char *event, const char *detail) {
	JsonDocument doc;
	doc["type"] = "event";
	doc["event"] = event;
	doc["detail"] = detail;
	const std::string msg = toJson(doc);
	g_ws.textAll(msg.c_str(), msg.size());
}

size_t clientCount() { return g_ws.count(); }

int awakeClientCount() {
	Locked lock;
	int n = 0;
	for (const auto &kv : g_clients) n += kv.second.awake ? 1 : 0;
	return n;
}

void closeAll() { g_ws.closeAll(); }

void loop(uint64_t now) {
	if (now - g_lastCleanupMs >= CLEANUP_MS) {
		g_lastCleanupMs = now;
		g_ws.cleanupClients();
	}
	std::deque<DeviceEvent> events;
	std::vector<uint32_t> due;
	std::string state;
	{
		Locked lock;
		events.swap(g_ctl->events);
		const uint16_t seq = g_ctl->changeSeq();
		for (auto &kv : g_clients) {
			if (kv.second.hz == 0) { // one push after each change
				if (kv.second.lastSeq != seq) {
					kv.second.lastSeq = seq;
					due.push_back(kv.first);
				}
			} else if (now - kv.second.lastPushMs >= 1000u / (uint32_t)kv.second.hz) {
				kv.second.lastPushMs = now;
				due.push_back(kv.first);
			}
		}
		if (!due.empty()) state = "{\"type\":\"state\",\"data\":" + g_ctl->stateJson() + "}";
	}
	for (const DeviceEvent &e : events) broadcastEvent(e.event.c_str(), e.detail.c_str());
	for (uint32_t id : due) sendTo(id, state);
}

} // namespace web
} // namespace aq
