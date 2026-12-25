/**
 * AquaLight wire protocol — shared types.
 *
 * This file is the contract between the firmware (ESP32-C3 "brain"), the local
 * server (discovery + proxy + simulator) and the web UI. docs/PROTOCOL.md
 * describes the transports; engine.ts is the reference implementation of the
 * lighting math that the firmware ports to C++.
 *
 * Conventions
 * - All color / intensity / level values are floats 0..1 (4 decimals on the wire).
 * - Times of day ("tod") are seconds after local midnight, 0..86399.
 * - Epoch values are UTC seconds.
 */

export const PROTOCOL_VERSION = 1;
export const MDNS_SERVICE = '_aqualight._tcp';
export const UDP_DISCOVERY_PORT = 41234;
export const UDP_DISCOVERY_PROBE = 'AQUALIGHT?';
export const MAX_MODULES = 4;
export const CHANNELS_PER_MODULE = 16;
export const MAX_STRIPS = 16;
export const MAX_KEYS_PER_STRIP = 48;
export const MAX_EFFECT_WINDOWS = 16;

// ---------------------------------------------------------------- colors
export type ChannelKey = 'r' | 'g' | 'b' | 'w' | 'ww';

/** Linear-light color. `w` = (cool/neutral) white channel, `ww` = warm white (RGBWW strips only). */
export interface Color {
	r: number;
	g: number;
	b: number;
	w: number;
	ww?: number;
}

// ---------------------------------------------------------------- strips
/**
 * white  = single-color strip, 1 channel  [W]
 * rgb    = 3 channels                      [R, G, B]
 * rgbw   = 4 channels                      [R, G, B, W]
 * rgbww  = 5 channels                      [R, G, B, W, WW]  (uses one channel of a neighbor connector)
 */
export type StripType = 'white' | 'rgb' | 'rgbw' | 'rgbww';

export const STRIP_CHANNELS: Record<StripType, ChannelKey[]> = {
	white: ['w'],
	rgb: ['r', 'g', 'b'],
	rgbw: ['r', 'g', 'b', 'w'],
	rgbww: ['r', 'g', 'b', 'w', 'ww'],
};

export interface StripConfig {
	id: number; // 0..15
	name: string;
	type: StripType;
	enabled: boolean;
	/** Global PWM channel per STRIP_CHANNELS[type] entry. module = floor(ch / 16), PCA9685 output = ch % 16. */
	channels: number[];
	/** Physical length in inches (for the UI and load estimate). */
	lengthIn: number;
	/** LED packages per inch (1 = 39/m, 2 = 79/m). */
	ledsPerIn: number;
	/** Measured / estimated current per channel at 100 % duty, amps (same order as channels). */
	fullCurrentA: number[];
	/** Hard cap on duty per channel, 0..1 (current / heat limit). */
	maxDuty: number;
	/**
	 * Physical mounting order in the hood, 0 = front (viewer side) .. n-1 = back. Display / 3D order only;
	 * independent of which connector (channels) the strip uses. Default = id.
	 */
	position?: number;
}

export interface DeviceConfig {
	name: string;
	strips: StripConfig[];
	/** Schedule evaluation interval (ms). Default 1000. */
	tickMs: number;
	/** Render / effect / PWM update rate (Hz). Default 50. */
	frameHz: number;
	/** Perceptual -> PWM gamma. Default 2.2. */
	gamma: number;
	/** PCA9685 PWM frequency (Hz). Default 1500 (max ~1526). */
	pwmHz: number;
	/** I2C bus clock (Hz). 100000 for long bus cables, 400000 for short. */
	i2cHz: number;
	/** Supply voltage, used for the watts estimate (fixed-supply drivers, rev E; rev F uses the measured strip voltage). */
	supplyV: number;
	/** Global power budget (W). Outputs scale down together above this. 0 = no limit. */
	powerBudgetW: number;
	/** Driver board temperature (deg C) where outputs begin to derate; full off at +15 C. */
	thermalDerateC: number;
	/** POSIX TZ string, e.g. "EST5EDT,M3.2.0,M11.1.0". */
	tz: string;
	ntpServer: string;
	/** Radio policy (docs/PROTOCOL.md "Radio"). Optional on input (absent = keep / defaults); the device always returns it. */
	radio?: RadioConfig;
	/** Front-panel indicator LEDs (docs/PROTOCOL.md "Panel LEDs"). Optional on input (absent = keep / defaults); the device always returns it. */
	panelLeds?: PanelLedConfig;
	/** Strip drive voltage on regulated drivers (rev F; docs/PROTOCOL.md "Drive voltage"). Optional on input; the device always returns it. */
	drive?: DriveConfig;
}

// ---------------------------------------------------------------- drive voltage (driver rev F)
/**
 * auto   = 12.0 V strip rail whatever the input voltage (12 V or 15 V adapter).
 * manual = setV (12.0..maxV); the regulator ramps to it in 0.1 V steps.
 */
export type DriveMode = 'auto' | 'manual';

export interface DriveConfig {
	mode: DriveMode;
	/** Manual strip voltage (V), 12.0..maxV, 0.1 V resolution. */
	setV: number;
	/** Highest allowed manual setpoint (V), 12.0..13.5. Default 13.0; above 13.0 = expert. */
	maxV: number;
	/** Scale W/G/B duties so the color mix stays as at 12 V when the strip voltage rises. Default true. */
	colorComp: boolean;
	/** Regulator output current limit per driver (A), 1..8 (the INA226 range ends at 8.19 A). Default 8. */
	iLimitA: number;
}

export const DRIVE_NOMINAL_V = 12;
/** Normal top of the manual slider. */
export const DRIVE_SAFE_MAX_V = 13;
/** Absolute (expert) limit of maxV. */
export const DRIVE_ABS_MAX_V = 13.5;
/** Input under-voltage: below this the driver outputs go off (fault 'uv'). */
export const DRIVE_MIN_VIN = 9;

export const DRIVE_DEFAULTS: DriveConfig = {
	mode: 'auto',
	setV: 12,
	maxV: 13,
	colorComp: true,
	iLimitA: 6,
};

/** fixed = rev E (strip rail = supply); regulated = rev F (TPS55289 buck-boost + INA226 in/out). */
export type DriverKind = 'fixed' | 'regulated';

/**
 * Regulator state of a rev F driver.
 * off = output disabled (boot, all strips dark is NOT off); ramp = moving to the target; ok = at target;
 * fault = outputs off (see `fault`).
 */
export type DriveStatus = 'off' | 'ramp' | 'ok' | 'fault';

/** uv = input under-voltage; scp / ocp / ovp = regulator status bits; i2c = regulator not answering. */
export type DriveFault = 'uv' | 'scp' | 'ocp' | 'ovp' | 'i2c';

/** Power telemetry of a regulated driver. Measurements are null until the first good read. */
export interface DrivePower {
	/** Input (adapter) voltage (V) and current (A), INA226 IN. */
	vin: number | null;
	iin: number | null;
	/** Strip rail voltage (V) and current (A), INA226 OUT. */
	vout: number | null;
	iout: number | null;
	/** Input / output power (W). */
	pin: number | null;
	pout: number | null;
	/** pout / pin 0..1 (null below 1 W input). */
	eff: number | null;
	/** Target strip voltage (V) from the drive config. */
	setV: number;
	/** Voltage the regulator is commanded to now (V; ramps to setV). */
	actV: number;
	status: DriveStatus;
	fault: DriveFault | null;
}

// ---------------------------------------------------------------- panel LEDs
/**
 * Front-panel STATUS / NET indicator LEDs.
 * on    = always on (default).
 * idle  = light after a panel button press (and at boot), dark `idleS` seconds later.
 * night = always on, dimmed to `nightPct` % between `nightFrom` and `nightTo` local hours (full brightness while the clock is not set).
 * off   = always off.
 */
export type PanelLedMode = 'on' | 'idle' | 'night' | 'off';

export interface PanelLedConfig {
	mode: PanelLedMode;
	/** Mode idle: seconds the LEDs stay lit after the last button press. 2..60. */
	idleS: number;
	/** Mode night: perceived brightness % during the night hours (PWM duty = pct^2.2). 1..100. */
	nightPct: number;
	/** Mode night: local hour the dim period starts (inclusive). 0..23. */
	nightFrom: number;
	/** Mode night: local hour the dim period ends (exclusive); wraps midnight. 0..23. nightFrom == nightTo = dim all day. */
	nightTo: number;
}

export const PANEL_LED_DEFAULTS: PanelLedConfig = {
	mode: 'on',
	idleS: 10,
	nightPct: 50,
	nightFrom: 18,
	nightTo: 6,
};

// ---------------------------------------------------------------- radio
/**
 * Idle radio policy. The lights always run from the stored config + schedule + RTC; the radio is only for control.
 * ble  = Bluetooth LE advertises slowly; Wi-Fi is off until something wakes it (default).
 * wifi = Wi-Fi stays joined (power save, low transmit power); BLE only during a panel wake.
 * off  = no radio at all until a panel wake or a sync check-in.
 */
export type RadioMode = 'ble' | 'wifi' | 'off';
/** home = join the home Wi-Fi (saved credentials). shared = all tanks use one AquaLight network that one tank hosts. */
export type NetworkMode = 'home' | 'shared';
/** auto = open the hotspot by itself when Wi-Fi is awake but no network can be joined (and on request); onDemand = only on a panel gesture or an app request. */
export type HotspotMode = 'auto' | 'onDemand';

export interface RadioConfig {
	mode: RadioMode;
	network: NetworkMode;
	hotspot: HotspotMode;
	/** Minutes Wi-Fi (or the hotspot) stays up after the last interactive request. 1..120. */
	awakeMin: number;
	/** Hours between background check-ins (Wi-Fi up for up to 2 min: time sync, server refresh). 0 = never. 0..168. */
	syncH: number;
	/** Shared network name (network 'shared'); the same on every tank. 1..32 bytes (UTF-8). */
	sharedSsid: string;
	/** Shared network WPA2 password, 8..63 printable ASCII chars (required for network 'shared'; '' otherwise allowed). */
	sharedPass: string;
	/** Reduced transmit power: Wi-Fi about 8.5 dBm instead of 20 dBm, BLE -6 dBm instead of +3 dBm. */
	lowTx: boolean;
	/** BLE advertising interval in seconds, 1..10 (longer = less radio, slower to connect: about 1-2 intervals). */
	bleIntervalS: number;
}

export const RADIO_DEFAULTS: RadioConfig = {
	mode: 'ble',
	network: 'home',
	hotspot: 'auto',
	awakeMin: 10,
	syncH: 24,
	sharedSsid: 'AquaLight-Net',
	sharedPass: '',
	lowTx: true,
	bleIntervalS: 2,
};

/** Why Wi-Fi is up right now. */
export type WakeReason = 'none' | 'always' | 'boot' | 'app' | 'panel' | 'sync' | 'peers';

export interface RadioStatus {
	mode: RadioMode;
	network: NetworkMode;
	/** off; connecting; station (joined home or shared net); hotspot (setup / on-demand AP); host (this tank runs the shared net). */
	wifi: 'off' | 'connecting' | 'station' | 'hotspot' | 'host';
	/** BLE advertising / connectable now. */
	ble: boolean;
	bleClients: number;
	/** Seconds until Wi-Fi goes back to sleep; -1 = no sleep pending (mode 'wifi', or Wi-Fi already off). */
	sleepInS: number;
	wake: WakeReason;
	/** Station count on our AP (hotspot / host), else 0. */
	apClients: number;
}

/** POST /api/radio body, WS / BLE {"type":"radio",...}. */
export interface RadioRequest {
	/** wake = Wi-Fi up on the configured network (extends the window if already up); hotspot = open the hotspot; sleep = back to the idle policy now. */
	op: 'wake' | 'hotspot' | 'sleep';
	/** Window length in minutes (default config.radio.awakeMin), 1..120. */
	min?: number;
}

/**
 * BLE advertising carries only flags + the service UUID (name in the scan response): no status data.
 * The tank sends nothing on its own; state is read only when a client connects and asks.
 */

// ---------------------------------------------------------------- schedule
export type Ease = 'linear' | 'smooth' | 'step';

export interface Keyframe {
	/** Time of day, seconds 0..86399. */
	t: number;
	/** Color (linear 0..1). */
	c: Color;
	/** Intensity multiplier 0..1. */
	i: number;
	/** Interpolation from this key to the next. Default 'smooth'. */
	ease?: Ease;
}

export interface StripTimeline {
	strip: number;
	keys: Keyframe[]; // sorted by t; at least 1
}

export type EffectType = 'none' | 'shimmer' | 'caustics' | 'clouds' | 'storm' | 'breathe' | 'hueDrift' | 'twinkle';

export interface EffectParams {
	type: EffectType;
	/** Overall effect amount 0..1. */
	level: number;
	/** Hue variation / randomness 0..1. */
	hueVar: number;
	/** Time multiplier (1 = periods as written). 0.1..10. */
	speed: number;
	/** Slow, large ("outer") function period, seconds. */
	outerPeriodS: number;
	/** Fast, small ("inner") function period, seconds. */
	innerPeriodS: number;
	/** Depth of the outer function 0..1. */
	outerDepth: number;
	/** Depth of the inner function 0..1. */
	innerDepth: number;
	/** Seed for per-strip phase and random events. */
	seed: number;
}

export interface EffectWindow {
	/** Start / end time of day (s). If from > to the window wraps midnight. from == to = all day. */
	from: number;
	to: number;
	/** Fade in / fade out duration (s) at the window edges. */
	fadeS: number;
	/** Affected strip ids; empty = all strips. */
	strips: number[];
	effect: EffectParams;
}

export interface Schedule {
	version: 1;
	name: string;
	/** Slew time to each new tick target (ms). Default 2000. */
	transitionMs: number;
	timelines: StripTimeline[];
	effects: EffectWindow[];
}

// ---------------------------------------------------------------- runtime state
export type Mode = 'off' | 'static' | 'schedule' | 'preview';

export interface StaticStrip {
	strip: number;
	c: Color;
	i: number;
}

/** A stored static look the front-panel MODE button can step through (device keeps up to 8). */
export interface Scene {
	name: string;
	strips: StaticStrip[];
	effect: EffectParams;
}

export const MAX_SCENES = 8;

export interface PreviewRequest {
	/** Time of day to start the preview at. */
	tod: number;
	/** Simulated seconds per real second (1 = real time, 3600 = 1 h per second). */
	speed: number;
	/** Preview auto-exits to the previous mode after this many real seconds. 0 = 600. */
	timeoutS: number;
}

export interface TimeInfo {
	epoch: number; // UTC seconds
	tz: string;
	tod: number; // local seconds after midnight
	valid: boolean; // false until set by RTC / NTP / API
	source: 'none' | 'rtc' | 'ntp' | 'api';
}

export interface StripState {
	id: number;
	/** Current rendered color (after slew + effects, before gamma / limits). */
	current: Color;
	/** Current schedule / static target (before effects). */
	target: Color;
	/** Duty per channel actually written (0..1, after gamma + limits). */
	duty: number[];
}

export interface ModuleInfo {
	index: number; // 0..3
	addr: number; // PCA9685 I2C address, 0x40 + index
	present: boolean;
	tempC: number | null; // LM75 on the driver board
	/** Driver kind (absent on older firmware = 'fixed'). */
	kind?: DriverKind;
	/** Regulated drivers only (kind 'regulated'). */
	power?: DrivePower;
}

export interface DeviceState {
	power: boolean;
	mode: Mode;
	/** Master brightness 0..1. */
	master: number;
	effectsEnabled: boolean;
	/** Global effect level multiplier 0..1 (front-panel adjustable). */
	effectsLevel: number;
	static: StaticStrip[];
	/** Effect applied in static mode (type 'none' = off). */
	staticEffect: EffectParams;
	preview: (PreviewRequest & { simTod: number }) | null;
	time: TimeInfo;
	strips: StripState[];
	modules: ModuleInfo[];
	/** Estimated output power (W) and the scale applied by the budget / thermal limiter. */
	powerW: number;
	limitScale: number;
	scheduleName: string;
	/** Index of the stored scene shown in static mode (-1 = custom static colors set by the app). */
	sceneIndex: number;
	/** Who made the last change: 'app' (HTTP/WS/BLE) or 'panel' (front-panel buttons). */
	lastChange: 'app' | 'panel' | 'boot';
	rssi: number | null;
	uptimeS: number;
}

export interface DeviceInfo {
	id: string; // stable, from MAC, e.g. "al-3c71bf123456"
	name: string;
	model: 'aqualight-brain' | 'aqualight-sim';
	fw: string;
	hw: string;
	protocol: number;
	mac: string;
	ip: string;
	host: string; // mDNS host name without .local
	channels: number; // 16 x modules present
	modules: ModuleInfo[];
	ble: boolean;
	uptimeS: number;
	/** Radio status (firmware with radio policy; absent on older firmware). */
	radio?: RadioStatus;
}

/** Partial update accepted by POST /api/state and the WS / BLE "state" op. */
export interface StatePatch {
	power?: boolean;
	mode?: Mode;
	master?: number;
	effectsEnabled?: boolean;
	effectsLevel?: number;
	static?: StaticStrip[];
	staticEffect?: EffectParams;
	preview?: PreviewRequest | null;
	/** Select a stored scene (static mode with that scene's colors + effect). */
	scene?: number;
}

export interface TimeSet {
	epoch: number;
	tz?: string;
}

export interface WifiSet {
	ssid: string;
	pass: string;
}

// ---------------------------------------------------------------- WebSocket / BLE messages
export type ClientMsg =
	| { type: 'hello'; client: string }
	| { type: 'state'; data: StatePatch }
	| { type: 'time'; data: TimeSet }
	| { type: 'identify' }
	/**
	 * hz 0..20: periodic state pushes (0 = none: events + a state push after each change only).
	 * awake: while this client stays connected, Wi-Fi does not go back to sleep (an open tank page).
	 */
	| { type: 'subscribe'; hz: number; awake?: boolean }
	| ({ type: 'radio' } & RadioRequest);

export type ServerMsg =
	| { type: 'info'; data: DeviceInfo }
	| { type: 'state'; data: DeviceState }
	| { type: 'ack'; op: string; ok: boolean; error?: string }
	| { type: 'event'; event: 'button' | 'schedule' | 'config' | 'thermal' | 'module' | 'radio' | 'drive'; detail: string };

// ---------------------------------------------------------------- local server (app/server) API
export interface KnownDevice {
	id: string;
	name: string;
	/** Base URL the server uses to reach the device, e.g. http://192.168.1.40 */
	url: string;
	source: 'mdns' | 'udp' | 'manual' | 'sim';
	online: boolean;
	lastSeen: number; // epoch ms
	info: DeviceInfo | null;
	/**
	 * Wi-Fi is asleep by policy (radio mode 'ble' / 'off'): not reachable over HTTP, but not broken.
	 * The server keeps the last state; a request through the proxy wakes it (BLE bridge) first.
	 * While asleep, `online` is false. The server re-sends `devices` when `asleep` or `info.radio` changes.
	 */
	asleep?: boolean;
	/** Seen advertising by the server's BLE bridge in the last 2 minutes (presence only; no status in the advertisement). */
	bleSeen?: boolean;
}

export type LocalServerMsg =
	| { type: 'devices'; data: KnownDevice[] }
	| { type: 'deviceState'; id: string; data: DeviceState }
	| { type: 'deviceOnline'; id: string; online: boolean };

/** Web UI -> local server (WS /ws). */
export type LocalClientMsg =
	/** visible: the UI tab is visible; open: device ids whose tank page is open (live view, keeps them awake). A hidden tab sends open: []. */
	{ type: 'view'; visible: boolean; open: string[] };

// ---------------------------------------------------------------- defaults
export const EFFECT_NONE: EffectParams = {
	type: 'none',
	level: 0,
	hueVar: 0,
	speed: 1,
	outerPeriodS: 60,
	innerPeriodS: 4,
	outerDepth: 0.5,
	innerDepth: 0.5,
	seed: 1,
};

export const BLACK: Color = { r: 0, g: 0, b: 0, w: 0, ww: 0 };
