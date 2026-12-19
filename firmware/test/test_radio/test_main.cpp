// Radio policy (docs/PROTOCOL.md "Radio"): wake windows, hotspot, sync check-in, modes, peers.
#include "core/json_codec.h"
#include "core/radio_policy.h"

#include <unity.h>

using namespace aq;

void setUp() {}
void tearDown() {}

static constexpr uint64_t MIN = 60000;
static constexpr uint64_t HOUR = 60 * MIN;

static RadioInputs net(bool timeValid = true, bool creds = true) {
	RadioInputs in;
	in.timeValid = timeValid;
	in.hasCredentials = creds;
	return in;
}

static RadioConfig config(RadioMode mode = RadioMode::Ble) {
	RadioConfig c;
	c.mode = mode;
	c.syncH = 0; // sync off unless a test sets it
	return c;
}

static void expectWifi(WifiTarget t, const RadioOutput &o) { TEST_ASSERT_EQUAL_STRING(toString(t), toString(o.wifi)); }
static void expectWake(WakeReason r, const RadioOutput &o) { TEST_ASSERT_EQUAL_STRING(toString(r), toString(o.wake)); }

/** Policy after the boot window ended (Wi-Fi off). */
static RadioPolicy asleep(const RadioConfig &c, uint64_t &now) {
	RadioPolicy p;
	p.begin(c, 0);
	now = c.awakeMin * MIN;
	p.update(now, net());
	return p;
}

static void test_boot_window() {
	RadioPolicy p;
	p.begin(config(), 0);
	const RadioOutput &o = p.update(0, net());
	expectWifi(WifiTarget::Station, o);
	expectWake(WakeReason::Boot, o);
	TEST_ASSERT_TRUE(o.ble);
	TEST_ASSERT_EQUAL_INT(600, o.sleepInS);
	expectWifi(WifiTarget::Station, p.update(10 * MIN - 1, net()));
	const RadioOutput &off = p.update(10 * MIN, net());
	expectWifi(WifiTarget::Off, off);
	expectWake(WakeReason::None, off);
	TEST_ASSERT_TRUE(off.ble); // mode ble keeps advertising
	TEST_ASSERT_EQUAL_INT(-1, off.sleepInS);
	// does not come back by itself
	expectWifi(WifiTarget::Off, p.update(5 * HOUR, net()));
}

static void test_boot_waits_for_time() {
	RadioPolicy p;
	p.begin(config(), 0);
	TEST_ASSERT_EQUAL_INT(1800, p.update(0, net(false)).sleepInS); // reports the 30 min cap
	expectWifi(WifiTarget::Station, p.update(10 * MIN, net(false)));
	expectWifi(WifiTarget::Station, p.update(29 * MIN, net(false)));
	expectWifi(WifiTarget::Off, p.update(30 * MIN, net(false))); // capped at 30 min
	// time arrives at 15 min: the boot window ends then
	RadioPolicy q;
	q.begin(config(), 0);
	expectWifi(WifiTarget::Station, q.update(14 * MIN, net(false)));
	expectWifi(WifiTarget::Off, q.update(15 * MIN, net(true)));
	// awakeMin longer than 30 min wins
	RadioConfig c = config();
	c.awakeMin = 45;
	RadioPolicy r;
	r.begin(c, 0);
	expectWifi(WifiTarget::Station, r.update(40 * MIN, net(false)));
	expectWifi(WifiTarget::Off, r.update(45 * MIN, net(false)));
}

static void test_wake_extend_sleep() {
	uint64_t now = 0;
	RadioPolicy p = asleep(config(), now);
	expectWifi(WifiTarget::Off, p.output());
	p.wake(now, 5, WakeReason::App);
	const RadioOutput &o = p.update(now, net());
	expectWifi(WifiTarget::Station, o);
	expectWake(WakeReason::App, o);
	TEST_ASSERT_EQUAL_INT(300, o.sleepInS);
	p.wake(now, 2, WakeReason::App); // a shorter wake does not cut the window
	TEST_ASSERT_EQUAL_INT(300, p.update(now, net()).sleepInS);
	p.wake(now + MIN, 0, WakeReason::App); // 0 = awakeMin, extends
	TEST_ASSERT_EQUAL_INT(600, p.update(now + MIN, net()).sleepInS);
	// activity restarts the awakeMin window
	p.activity(now + 8 * MIN);
	expectWifi(WifiTarget::Station, p.update(now + 17 * MIN, net()));
	expectWifi(WifiTarget::Off, p.update(now + 18 * MIN, net()));
	// activity while asleep does not wake
	p.activity(now + 19 * MIN);
	expectWifi(WifiTarget::Off, p.update(now + 19 * MIN, net()));
	// sleep ends everything at once
	p.wake(now + 20 * MIN, 60, WakeReason::App);
	expectWifi(WifiTarget::Station, p.update(now + 20 * MIN, net()));
	p.sleep(now + 21 * MIN);
	const RadioOutput &s = p.update(now + 21 * MIN, net());
	expectWifi(WifiTarget::Off, s);
	expectWake(WakeReason::None, s);
	TEST_ASSERT_TRUE(s.ble);
}

static void test_sleep_during_boot() {
	RadioPolicy p;
	p.begin(config(), 0);
	p.update(0, net(false));
	p.sleep(MIN);
	expectWifi(WifiTarget::Off, p.update(MIN, net(false)));
}

static void test_awake_clients_hold() {
	uint64_t now = 0;
	RadioPolicy p = asleep(config(), now);
	p.wake(now, 1, WakeReason::App);
	RadioInputs in = net();
	in.awakeClients = 1;
	for (int m = 0; m <= 60; m++) expectWifi(WifiTarget::Station, p.update(now + m * MIN, in));
	TEST_ASSERT_EQUAL_INT(600, p.output().sleepInS);
	in.awakeClients = 0; // client gone: awakeMin from the last hold
	expectWifi(WifiTarget::Station, p.update(now + 69 * MIN, in));
	expectWifi(WifiTarget::Off, p.update(now + 70 * MIN, in));
	// holders do not wake a sleeping radio
	in.awakeClients = 1;
	expectWifi(WifiTarget::Off, p.update(now + 71 * MIN, in));
	// ... and do not undo an explicit sleep
	p.wake(now + 72 * MIN, 0, WakeReason::App);
	p.update(now + 72 * MIN, in);
	p.sleep(now + 73 * MIN);
	expectWifi(WifiTarget::Off, p.update(now + 73 * MIN, in));
}

static void test_hotspot_auto() {
	RadioPolicy p;
	p.begin(config(), 0);
	RadioInputs in = net();
	expectWifi(WifiTarget::Station, p.update(0, in));
	in.staDownMs = 19999;
	expectWifi(WifiTarget::Station, p.update(19999, in));
	in.staDownMs = 20000;
	expectWifi(WifiTarget::StationAndHotspot, p.update(20000, in));
	in.staDownMs = 1000; // station retry restarted its attempt: the hotspot stays
	expectWifi(WifiTarget::StationAndHotspot, p.update(21000, in));
	in.staConnected = true;
	in.staDownMs = 0;
	expectWifi(WifiTarget::Station, p.update(22000, in)); // joined: hotspot closes
	// no credentials: hotspot at once
	RadioPolicy q;
	q.begin(config(), 0);
	expectWifi(WifiTarget::Hotspot, q.update(0, net(true, false)));
	expectWifi(WifiTarget::Off, q.update(10 * MIN, net(true, false)));
}

static void test_hotspot_on_demand() {
	RadioConfig c = config();
	c.hotspot = HotspotMode::OnDemand;
	RadioPolicy p;
	p.begin(c, 0);
	RadioInputs in = net();
	in.staDownMs = 5 * MIN;
	expectWifi(WifiTarget::Station, p.update(5 * MIN, in)); // never opens by itself
	expectWifi(WifiTarget::Off, p.update(5 * MIN, net(true, false))); // nothing to join
	// the gesture / request opens it with any setting
	p.hotspot(6 * MIN, 0, WakeReason::Panel);
	const RadioOutput &o = p.update(6 * MIN, in);
	expectWifi(WifiTarget::StationAndHotspot, o);
	expectWake(WakeReason::Panel, o);
	TEST_ASSERT_EQUAL_INT(600, o.sleepInS);
	expectWifi(WifiTarget::Hotspot, p.update(6 * MIN, net(true, false)));
	expectWifi(WifiTarget::Off, p.update(16 * MIN, net(true, false)));
	// activity keeps the hotspot open
	p.hotspot(20 * MIN, 5, WakeReason::App);
	p.update(20 * MIN, net(true, false));
	p.activity(24 * MIN);
	expectWifi(WifiTarget::Hotspot, p.update(33 * MIN, net(true, false)));
	expectWifi(WifiTarget::Off, p.update(34 * MIN, net(true, false)));
}

static void test_shared_network() {
	RadioConfig c = config();
	c.network = NetworkMode::Shared;
	c.sharedPass = "fishfish";
	RadioPolicy p;
	p.begin(c, 0);
	RadioInputs in = net(true, false); // home credentials do not matter
	in.staDownMs = 5 * MIN;
	expectWifi(WifiTarget::Station, p.update(MIN, in)); // join or host: never the hotspot fallback
	p.hotspot(2 * MIN, 0, WakeReason::App);
	expectWifi(WifiTarget::Hotspot, p.update(2 * MIN, in));
}

static void test_peers_keep_host_awake() {
	RadioConfig c = config();
	c.network = NetworkMode::Shared;
	c.sharedPass = "fishfish";
	RadioPolicy p;
	p.begin(c, 0);
	RadioInputs in = net();
	in.wifi = WifiState::Host;
	in.apClients = 2;
	const RadioOutput &o = p.update(11 * MIN, in);
	expectWifi(WifiTarget::Station, o);
	expectWake(WakeReason::Peers, o);
	TEST_ASSERT_EQUAL_INT(-1, o.sleepInS);
	expectWifi(WifiTarget::Station, p.update(5 * HOUR, in));
	in.apClients = 0;
	expectWifi(WifiTarget::Off, p.update(5 * HOUR + 1, in));
	// stations on a plain hotspot are not peers
	in.wifi = WifiState::Hotspot;
	in.apClients = 1;
	expectWifi(WifiTarget::Off, p.update(5 * HOUR + 2, in));
}

static void test_sync_check_in() {
	RadioConfig c = config();
	c.syncH = 1;
	RadioPolicy p;
	p.begin(c, 0);
	RadioInputs in = net();
	expectWifi(WifiTarget::Off, p.update(30 * MIN, in));
	const RadioOutput &o = p.update(HOUR, in);
	expectWifi(WifiTarget::Station, o);
	expectWake(WakeReason::Sync, o);
	TEST_ASSERT_EQUAL_INT(120, o.sleepInS);
	// time sync at +10 s: ends 30 s later
	p.timeSynced(HOUR + 10000);
	expectWifi(WifiTarget::Station, p.update(HOUR + 39999, in));
	expectWifi(WifiTarget::Off, p.update(HOUR + 40000, in));
	// next check-in: no time sync -> max 2 min; a long join failure never opens the hotspot
	in.staDownMs = 60000;
	expectWifi(WifiTarget::Station, p.update(2 * HOUR + 1000, in));
	expectWifi(WifiTarget::Station, p.update(2 * HOUR + 119999 + 1000, in));
	expectWifi(WifiTarget::Off, p.update(2 * HOUR + 120000 + 1000, in));
	// a time sync outside a check-in changes nothing
	p.timeSynced(2 * HOUR + 10 * MIN);
	expectWifi(WifiTarget::Off, p.update(2 * HOUR + 10 * MIN, in));
}

static void test_sync_never_and_reschedule() {
	RadioConfig c = config();
	c.syncH = 0;
	RadioPolicy p;
	p.begin(c, 0);
	for (int h = 1; h <= 200; h += 7) expectWifi(WifiTarget::Off, p.update(h * HOUR, net()));
	// enabling it starts the timer from now
	c.syncH = 2;
	p.setConfig(c, 200 * HOUR);
	expectWifi(WifiTarget::Off, p.update(201 * HOUR, net()));
	expectWifi(WifiTarget::Station, p.update(202 * HOUR, net()));
}

static void test_mode_wifi() {
	RadioPolicy p;
	p.begin(config(RadioMode::Wifi), 0);
	for (uint64_t t : {(uint64_t)0, 11 * MIN, 50 * HOUR}) {
		const RadioOutput &o = p.update(t, net());
		expectWifi(WifiTarget::Station, o);
		expectWake(WakeReason::Always, o);
		TEST_ASSERT_FALSE(o.ble);
		TEST_ASSERT_EQUAL_INT(-1, o.sleepInS);
	}
	p.sleep(50 * HOUR);
	expectWifi(WifiTarget::Station, p.update(50 * HOUR, net())); // sleep = back to idle = still joined
	// panel wake: BLE for awakeMin (fast advertising)
	p.wake(51 * HOUR, 0, WakeReason::Panel, true);
	const RadioOutput &o = p.update(51 * HOUR, net());
	TEST_ASSERT_TRUE(o.ble);
	TEST_ASSERT_TRUE(o.fastAdvertising);
	expectWake(WakeReason::Always, o);
	TEST_ASSERT_TRUE(p.update(51 * HOUR + 9 * MIN, net()).ble);
	TEST_ASSERT_FALSE(p.update(51 * HOUR + 10 * MIN, net()).ble);
	// the hotspot fallback still applies (Wi-Fi is awake)
	RadioInputs in = net();
	in.staDownMs = 30000;
	expectWifi(WifiTarget::StationAndHotspot, p.update(52 * HOUR, in));
}

static void test_mode_off() {
	RadioConfig c = config(RadioMode::Off);
	c.syncH = 24;
	RadioPolicy p;
	p.begin(c, 0);
	const RadioOutput &boot = p.update(0, net());
	expectWifi(WifiTarget::Station, boot); // boot window still runs
	TEST_ASSERT_FALSE(boot.ble);
	const RadioOutput &idle = p.update(10 * MIN, net());
	expectWifi(WifiTarget::Off, idle);
	TEST_ASSERT_FALSE(idle.ble);
	// panel wake: Wi-Fi + BLE
	p.wake(HOUR, 0, WakeReason::Panel, true);
	const RadioOutput &w = p.update(HOUR, net());
	expectWifi(WifiTarget::Station, w);
	TEST_ASSERT_TRUE(w.ble);
	expectWake(WakeReason::Panel, w);
	const RadioOutput &after = p.update(HOUR + 10 * MIN, net());
	expectWifi(WifiTarget::Off, after);
	TEST_ASSERT_FALSE(after.ble);
	// sync check-in still runs
	const RadioOutput &s = p.update(24 * HOUR, net());
	expectWifi(WifiTarget::Station, s);
	expectWake(WakeReason::Sync, s);
	TEST_ASSERT_FALSE(s.ble);
}

static void test_mode_ble_panel_wake_fast_adv() {
	uint64_t now = 0;
	RadioPolicy p = asleep(config(), now);
	TEST_ASSERT_TRUE(p.output().ble);
	TEST_ASSERT_FALSE(p.output().fastAdvertising);
	p.wake(now, 0, WakeReason::Panel, true);
	TEST_ASSERT_TRUE(p.update(now, net()).fastAdvertising);
	TEST_ASSERT_FALSE(p.update(now + 10 * MIN, net()).fastAdvertising);
	TEST_ASSERT_TRUE(p.output().ble);
}

int main(int, char **) {
	UNITY_BEGIN();
	RUN_TEST(test_boot_window);
	RUN_TEST(test_boot_waits_for_time);
	RUN_TEST(test_wake_extend_sleep);
	RUN_TEST(test_sleep_during_boot);
	RUN_TEST(test_awake_clients_hold);
	RUN_TEST(test_hotspot_auto);
	RUN_TEST(test_hotspot_on_demand);
	RUN_TEST(test_shared_network);
	RUN_TEST(test_peers_keep_host_awake);
	RUN_TEST(test_sync_check_in);
	RUN_TEST(test_sync_never_and_reschedule);
	RUN_TEST(test_mode_wifi);
	RUN_TEST(test_mode_off);
	RUN_TEST(test_mode_ble_panel_wake_fast_adv);
	return UNITY_END();
}
