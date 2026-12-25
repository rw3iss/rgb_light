// AquaLight brain firmware (ESP32-C3). Main loop: buttons, schedule tick, frame render +
// PCA9685 writes, sensors, hot-plug, persistence, Wi-Fi / WebSocket / BLE service.
#include "app_lock.h"
#include "core/buttons.h"
#include "core/pca9685_regs.h"
#include "core/controller.h"
#include "core/panel_leds.h"
#include "core/status_led.h"
#include "esp_platform.h"
#include "hal/i2c_bus.h"
#include "hal/panel.h"
#include "hal/pca9685.h"
#include "hal/pins.h"
#include "hal/power.h"
#include "hal/sensors.h"
#include "hal/storage.h"
#include "net/ble_service.h"
#include "net/web_api.h"
#include "net/wifi_manager.h"

#include <Arduino.h>
#include <esp_timer.h>

#include <algorithm>
#include <cstdlib>

using namespace aq;

namespace {

constexpr const char *CONFIG_PATH = "/config.json";
constexpr const char *SCHEDULE_PATH = "/schedule.json";
constexpr const char *STATE_PATH = "/state.json";
constexpr const char *SCENES_PATH = "/scenes.json";

constexpr uint32_t BUTTON_POLL_MS = 5;
constexpr uint32_t SENSOR_POLL_MS = 1000;
constexpr uint32_t HOTPLUG_SCAN_MS = 5000;
constexpr uint32_t DRIVE_POLL_MS = 100; // rev F: telemetry + one ramp step (0.1 V)
constexpr uint32_t LED_UPDATE_MS = 20;
constexpr uint32_t RADIO_POLL_MS = 100;
constexpr double MAX_FRAME_DT_MS = 250;

WifiManager g_wifi;
EspPlatform g_platform(g_wifi);
Controller *g_ctl = nullptr; // heap: the controller holds a few KB of vectors / strings
ButtonPanel g_buttons;
Pca9685 g_pca[MAX_MODULES];
DeviceIdentity g_ident;

uint64_t g_nextFrameUs = 0;
uint64_t g_lastFrameUs = 0;
uint64_t g_nextTickMs = 0;
uint64_t g_nextButtonMs = 0;
uint64_t g_nextSensorMs = 0;
uint64_t g_nextScanMs = 0;
uint64_t g_nextDriveMs = 0;
bool g_inaIn[MAX_MODULES] = {};  // rev F INA226 IN answered at init
bool g_inaOut[MAX_MODULES] = {}; // rev F INA226 OUT answered at init
uint64_t g_nextLedMs = 0;
uint64_t g_nextRadioMs = 0;
uint64_t g_lastActivityMs = 0; // last panel button press (0 = boot): panel LED mode idle
WifiState g_lastWifiState = WifiState::Off;
bool g_writeFailed = false;
std::string g_consoleLine;

uint64_t nowUs() { return (uint64_t)esp_timer_get_time(); }
uint64_t nowMs() { return nowUs() / 1000; }

// ---------------------------------------------------------------- driver modules
void initModule(int m) {
	const bool ok = g_pca[m].begin(addr::pca9685(m), g_ctl->cfg.pwmHz);
	float t = 0;
	const bool hasTemp = ok && lm75::read(addr::lm75(m), t);
	g_ctl->setModule(m, ok, hasTemp, t);
	// rev F: regulated only when the TPS55289 answers (rev E has nothing at 0x74 / 0x75)
	const uint8_t tps = addr::tps(m);
	const bool regulated = ok && tps && tps55289hal::probe(tps) && tps55289hal::begin(tps);
	g_inaIn[m] = regulated && ina226hal::begin(addr::inaIn(m));
	g_inaOut[m] = regulated && ina226hal::begin(addr::inaOut(m));
	g_ctl->setModuleRegulated(m, regulated);
	if (ok)
		Serial.printf("[bus] module %d at 0x%02X%s%s%s%s\n", m, addr::pca9685(m), hasTemp ? " + LM75" : "",
		              regulated ? " + TPS55289 (rev F)" : "", g_inaIn[m] ? " + INA IN" : "", g_inaOut[m] ? " + INA OUT" : "");
}

/** Rev F: read the regulator status + both INA226s, run one drive control step, write the command. */
void pollDrives(uint64_t now) {
	for (int m = 0; m < MAX_MODULES; m++) {
		const ModuleInfo &info = g_ctl->modules[m];
		if (!info.present || !info.regulated) continue;
		const uint8_t tps = addr::tps(m);
		DriveReading r;
		r.regOk = tps55289hal::readStatus(tps, r.status);
		r.inOk = g_inaIn[m] && ina226hal::read(addr::inaIn(m), r.vin, r.iin, r.pin);
		r.outOk = g_inaOut[m] && ina226hal::read(addr::inaOut(m), r.vout, r.iout, r.pout);
		const DriveCommand c = g_ctl->driveUpdate(m, r, now);
		bool w = true;
		if (c.setEnable && !c.enable) w = tps55289hal::setEnabled(tps, false) && w; // off first
		if (c.setLimit) w = tps55289hal::setCurrentLimit(tps, c.iLimitA) && w;
		if (c.setRef) w = tps55289hal::setVoltage(tps, c.refV) && w;
		if (c.setEnable && c.enable) w = tps55289hal::setEnabled(tps, true) && w; // REF first, then OE
		if (!w) Serial.printf("[drive] module %d: regulator write failed\n", m);
	}
}

/**
 * Probe all module addresses; configure newly connected modules (and modules that lost their
 * setup through a power cycle), drop removed ones.
 */
void scanModules() {
	for (int m = 0; m < MAX_MODULES; m++) {
		const bool present = i2c::probe(addr::pca9685(m));
		const ModuleInfo &info = g_ctl->modules[m];
		if (present && (!info.present || !g_pca[m].configured())) initModule(m);
		else if (!present && info.present) {
			g_ctl->setModule(m, false, false, 0);
			Serial.printf("[bus] module %d removed\n", m);
		}
	}
}

void pollTemperatures() {
	for (int m = 0; m < MAX_MODULES; m++) {
		const ModuleInfo &info = g_ctl->modules[m];
		if (!info.present) continue;
		float t = 0;
		const bool ok = lm75::read(addr::lm75(m), t);
		g_ctl->setModule(m, true, ok, ok ? t : info.tempC);
	}
}

void writeOutputs() {
	const std::vector<uint16_t> &pwm = g_ctl->pwm();
	for (int m = 0; m < MAX_MODULES; m++) {
		if (!g_ctl->modules[m].present) continue;
		if (!g_pca[m].write(&pwm[m * CHANNELS_PER_MODULE])) g_writeFailed = true;
	}
}

void reconfigureHardware() {
	i2c::setClock(g_ctl->cfg.i2cHz);
	for (int m = 0; m < MAX_MODULES; m++)
		if (g_ctl->modules[m].present) initModule(m);
	Serial.printf("[bus] i2c %u Hz, pwm %u Hz\n", (unsigned)g_ctl->cfg.i2cHz, (unsigned)g_ctl->cfg.pwmHz);
}

// ---------------------------------------------------------------- persistence
void loadFiles() {
	std::string s;
	if (storage::read(CONFIG_PATH, s) && g_ctl->loadConfig(s.data(), s.size())) Serial.println("[fs] config.json loaded");
	else Serial.println("[fs] default config");
	if (storage::read(SCHEDULE_PATH, s) && g_ctl->loadSchedule(s.data(), s.size()))
		Serial.println("[fs] schedule.json loaded");
	else Serial.println("[fs] default schedule");
	if (storage::read(SCENES_PATH, s) && g_ctl->loadScenes(s.data(), s.size())) Serial.println("[fs] scenes.json loaded");
	else Serial.println("[fs] default scenes");
	if (storage::read(STATE_PATH, s) && g_ctl->loadState(s.data(), s.size())) Serial.println("[fs] state.json loaded");
}

void saveFiles(uint64_t now, bool force) {
	if (g_ctl->configDirty) {
		g_ctl->configDirty = false;
		if (!storage::write(CONFIG_PATH, g_ctl->configJson())) Serial.println("[fs] config.json write failed");
	}
	if (g_ctl->scheduleDirty) {
		g_ctl->scheduleDirty = false;
		if (!storage::write(SCHEDULE_PATH, g_ctl->scheduleJson())) Serial.println("[fs] schedule.json write failed");
	}
	if (g_ctl->scenesDirty) {
		g_ctl->scenesDirty = false;
		if (!storage::write(SCENES_PATH, g_ctl->scenesJson())) Serial.println("[fs] scenes.json write failed");
	}
	if (g_ctl->stateDirty && (force || g_ctl->stateSaveDue(now))) {
		g_ctl->stateDirty = false;
		if (!storage::write(STATE_PATH, g_ctl->persistedStateJson())) Serial.println("[fs] state.json write failed");
	}
}

// ---------------------------------------------------------------- serial console
void consoleCommand(const std::string &line) {
	if (line == "help") {
		Serial.println("commands: info | state | config | schedule | scenes | time | scan | heap | radio | wake [min] | "
		               "sleep | hotspot [min] | wifi <ssid> [pass] | forget | reboot");
	} else if (line == "info") {
		Serial.println(g_ctl->infoJson().c_str());
	} else if (line == "state") {
		Serial.println(g_ctl->stateJson().c_str());
	} else if (line == "config") {
		Serial.println(g_ctl->configJson().c_str());
	} else if (line == "schedule") {
		Serial.println(g_ctl->scheduleJson().c_str());
	} else if (line == "scenes") {
		Serial.println(g_ctl->scenesJson().c_str());
	} else if (line == "time") {
		Serial.println(g_ctl->handle("GET", "/api/time", nullptr, 0, nowMs()).body.c_str());
	} else if (line == "scan") {
		for (uint8_t a = 1; a < 127; a++)
			if (i2c::probe(a)) Serial.printf("  0x%02X\n", a);
	} else if (line == "heap") {
		Serial.printf("free %u, min free %u, largest block %u\n", (unsigned)ESP.getFreeHeap(),
		              (unsigned)ESP.getMinFreeHeap(), (unsigned)ESP.getMaxAllocHeap());
	} else if (line.rfind("wifi ", 0) == 0) {
		const std::string args = line.substr(5);
		const size_t sp = args.find(' ');
		const std::string ssid = args.substr(0, sp);
		const std::string pass = sp == std::string::npos ? "" : args.substr(sp + 1);
		g_platform.setWifi(ssid, pass);
		Serial.printf("saved \"%s\", rebooting\n", ssid.c_str());
	} else if (line == "radio") {
		const RadioOutput &o = g_ctl->radio.output();
		Serial.printf("%s\nwifi target %s, ble %s%s, credentials %s\n", g_ctl->radioJson().c_str(), toString(o.wifi),
		              o.ble ? "on" : "off", o.fastAdvertising ? " (fast)" : "", g_wifi.hasCredentials() ? "yes" : "no");
	} else if (line == "wake" || line.rfind("wake ", 0) == 0 || line == "hotspot" || line.rfind("hotspot ", 0) == 0 ||
	           line == "sleep") {
		RadioRequest req;
		const size_t sp = line.find(' ');
		const std::string op = line.substr(0, sp);
		req.op = op == "wake" ? RadioOp::Wake : op == "hotspot" ? RadioOp::Hotspot : RadioOp::Sleep;
		if (sp != std::string::npos) req.min = std::max(1, std::min(MAX_AWAKE_MIN, atoi(line.c_str() + sp + 1)));
		g_ctl->radioRequest(req, nowMs());
		Serial.println(g_ctl->radioJson().c_str());
	} else if (line == "forget") {
		g_platform.forgetWifi();
	} else if (line == "reboot") {
		g_platform.requestReboot();
	} else if (!line.empty()) {
		Serial.println("unknown command (help)");
	}
}

void pollConsole() {
	while (Serial.available()) {
		const char c = (char)Serial.read();
		if (c == '\r') continue;
		if (c == '\n') {
			consoleCommand(g_consoleLine);
			g_consoleLine.clear();
		} else if (g_consoleLine.size() < 160) {
			g_consoleLine += c;
		}
	}
}

// ---------------------------------------------------------------- loop steps
void updateNetStatus() {
	NetStatus &n = g_ctl->net;
	n.mode = g_wifi.mode();
	n.ip = g_wifi.ip();
	n.hasRssi = g_wifi.staConnected();
	n.rssi = n.hasRssi ? g_wifi.rssi() : 0;
	n.wifi = g_wifi.state();
	n.apClients = g_wifi.apStations();
	n.bleClients = (int)ble::connectedCount();
}

/** Radio policy: feed the inputs, apply the output to Wi-Fi and BLE. */
void runRadio(uint64_t now) {
	RadioInputs in;
	in.timeValid = g_platform.clockValid();
	in.hasCredentials = g_wifi.hasCredentials();
	in.staConnected = g_wifi.staConnected();
	in.staDownMs = g_wifi.staDownMs(now);
	in.wifi = g_wifi.state();
	in.apClients = g_wifi.apStations();
	in.awakeClients = web::awakeClientCount();
	const RadioOutput &o = g_ctl->radio.update(now, in);
	const RadioConfig &rc = g_ctl->cfg.radio;
	WifiPlan plan;
	plan.target = o.wifi;
	plan.network = rc.network;
	plan.sharedSsid = rc.sharedSsid;
	plan.sharedPass = rc.sharedPass;
	plan.lowTx = rc.lowTx;
	if (plan.target == WifiTarget::Off && g_wifi.state() != WifiState::Off) {
		web::closeAll(); // say goodbye while the link is still up
		g_platform.stopNtp();
	}
	g_wifi.apply(plan, now);
	ble::setAdvertising(o.ble, o.fastAdvertising, rc.bleIntervalS, rc.lowTx);

	const WifiState st = g_wifi.state();
	if (st != g_lastWifiState) {
		Serial.printf("[radio] wifi %s (wake %s, sleep in %d s)\n", toString(st), toString(o.wake), (int)o.sleepInS);
		if (st == WifiState::Host) g_ctl->pushEvent("radio", "host");
		else if (st == WifiState::Station) g_ctl->pushEvent("radio", "station");
		g_lastWifiState = st;
	}
	updateNetStatus();
}

void runTick(uint64_t now) {
	g_ctl->updateClock(g_platform.epochNow(), g_platform.clockValid(), g_platform.clockSource());
	g_ctl->tick(now);
	g_nextTickMs = now + g_ctl->cfg.tickMs;
}

void runFrame(uint64_t us) {
	double dtMs = g_lastFrameUs ? (us - g_lastFrameUs) / 1000.0 : 0;
	if (dtMs > MAX_FRAME_DT_MS) dtMs = MAX_FRAME_DT_MS;
	g_lastFrameUs = us;
	g_ctl->frame(us / 1000, dtMs, us / 1e6);
	writeOutputs();
}

void updateLeds(uint64_t now) {
	const LedPattern status = statusPattern(g_ctl->thermalLimited(), g_ctl->anyModule(), g_ctl->time.valid);
	const TimeInfo &t = g_ctl->time;
	float duty = panelLedDuty(g_ctl->cfg.panelLeds, now - g_lastActivityMs, (int)(t.tod / 3600) % 24, t.valid);
	bool statusOn = ledLevel(status, now);
	if (g_ctl->identifyActive(now)) {
		statusOn = (now / 100) % 2 == 0;
		duty = 1.0f; // identify always shows, whatever the LED mode
	}
	const bool netOn = ledLevel(netPattern(g_wifi.mode()), now); // LED_NET off while Wi-Fi sleeps
	panel::setLeds(statusOn ? duty : 0.0f, netOn ? duty : 0.0f);
}

} // namespace

// ---------------------------------------------------------------- Arduino entry points
void setup() {
	// Keep the module outputs disabled until every PCA9685 is configured.
	pinMode(pins::BUS_OE_N, OUTPUT);
	digitalWrite(pins::BUS_OE_N, HIGH);

	Serial.begin(115200);
	delay(200);
	Serial.printf("\nAquaLight %s (%s)\n", AQUALIGHT_FW_VERSION, AQUALIGHT_HW_VERSION);

	AppLock::init();
	panel::begin();
	g_ctl = new Controller(g_platform);
	g_ident = readIdentity();
	g_ctl->net.id = g_ident.id;
	g_ctl->net.mac = g_ident.mac;
	g_ctl->net.host = g_ident.host;
	g_ctl->net.ble = true; // BLE stack up (advertising follows the radio policy)

	if (!storage::begin()) Serial.println("[fs] LittleFS mount failed");
	loadFiles();

	i2c::begin(g_ctl->cfg.i2cHz);
	g_platform.beginClock(g_ctl->cfg.tz);
	scanModules();
	digitalWrite(pins::BUS_OE_N, LOW); // outputs on (all channels start full off)
	g_ctl->events.clear();             // boot-time module events are not news

	g_wifi.begin(g_ident, g_ctl->cfg.name, [] {
		Locked lock;
		return g_ctl->infoJson();
	});
	web::begin(*g_ctl);
	ble::begin(g_ident.apName, *g_ctl);

	const uint64_t now = nowMs();
	g_ctl->radio.begin(g_ctl->cfg.radio, now); // boot window
	{
		Locked lock;
		runRadio(now);
	}
	runTick(now);
	g_nextFrameUs = nowUs();
	g_nextScanMs = now + HOTPLUG_SCAN_MS;
	g_nextSensorMs = now + SENSOR_POLL_MS;
	Serial.printf("[boot] ready, free heap %u; type 'help' for console commands\n", (unsigned)ESP.getFreeHeap());
}

void loop() {
	const uint64_t us = nowUs();
	const uint64_t now = us / 1000;
	{
		Locked lock;

		if (now >= g_nextButtonMs) {
			g_nextButtonMs = now + BUTTON_POLL_MS;
			PanelAction actions[ButtonPanel::MAX_ACTIONS];
			const uint8_t pressed = panel::readButtons();
			if (pressed) g_lastActivityMs = now; // wakes the panel LEDs (mode idle)
			const int n = g_buttons.update(pressed, (uint32_t)now, actions, ButtonPanel::MAX_ACTIONS);
			for (int i = 0; i < n; i++) {
				Serial.printf("[btn] %s\n", toString(actions[i]));
				g_ctl->panel(actions[i], now);
			}
		}

		g_platform.loop(now);
		if (g_ctl->tickPending() || now >= g_nextTickMs) runTick(now);

		const uint32_t frameHz = g_ctl->cfg.frameHz ? g_ctl->cfg.frameHz : 50;
		if (us >= g_nextFrameUs) {
			runFrame(us);
			g_nextFrameUs += 1000000u / frameHz;
			if (g_nextFrameUs <= us) g_nextFrameUs = us + 1000000u / frameHz; // fell behind: skip
		}

		if (now >= g_nextSensorMs) {
			g_nextSensorMs = now + SENSOR_POLL_MS;
			pollTemperatures();
			g_ctl->uptimeS = (uint32_t)(now / 1000);
		}
		if (now >= g_nextDriveMs) {
			g_nextDriveMs = now + DRIVE_POLL_MS;
			pollDrives(now);
		}
		if (g_writeFailed || now >= g_nextScanMs) {
			g_writeFailed = false;
			g_nextScanMs = now + HOTPLUG_SCAN_MS;
			scanModules();
		}

		if (g_ctl->hardwareDirty) {
			g_ctl->hardwareDirty = false;
			reconfigureHardware();
		}
		if (g_platform.takeForgetWifi()) {
			Serial.println("[wifi] credentials cleared, opening the hotspot");
			g_wifi.forgetCredentials();
			g_ctl->radio.hotspot(now, 0, WakeReason::Panel);
			g_nextRadioMs = now;
		}
		if (now >= g_nextRadioMs) {
			g_nextRadioMs = now + RADIO_POLL_MS;
			runRadio(now);
		}
		g_wifi.loop(now);
		if (g_wifi.takeConnectedEdge() || (g_ctl->ntpDirty && g_wifi.staConnected())) {
			g_ctl->ntpDirty = false;
			g_platform.startNtp(g_ctl->cfg.tz, g_ctl->cfg.ntpServer);
		}
		if (g_platform.takeNtpSyncEdge()) g_ctl->radio.timeSynced(now);

		const bool rebooting = g_platform.rebootDue(now);
		saveFiles(now, rebooting);
		if (rebooting) {
			Serial.println("[boot] rebooting");
			Serial.flush();
			ESP.restart();
		}

		if (now >= g_nextLedMs) {
			g_nextLedMs = now + LED_UPDATE_MS;
			updateLeds(now);
		}
		pollConsole();
	}
	web::loop(now);
	ble::loop(now);
	delay(1);
}
