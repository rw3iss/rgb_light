/**
 * Simulated AquaLight brain: a real HTTP + WebSocket server that implements the device API
 * from docs/PROTOCOL.md by running the shared reference Engine.
 *
 * - tick every cfg.tickMs, frames at clamp(cfg.frameHz, 20, 50) Hz
 * - clock = this PC's clock (+ offset set via POST /api/time); tod from the config's POSIX TZ
 * - fake LM75 driver-board temperatures that follow output power
 * - profile driver 'regulated': rev F power stage per module (drive-sim.ts): input voltage (opts.vin,
 *   POST /api/sim/vin), strip-rail ramp / limits / under-voltage, INA226-like telemetry in modules[].power
 * - config / schedule / runtime state persist to <dataDir>/<id>.json
 * - radio policy (PROTOCOL.md "Radio"): in modes 'ble' / 'off' "Wi-Fi" sleeps after the awake window:
 *   the HTTP server then drops every new connection, like an unreachable tank. BLE is emulated in-process
 *   (bleAdvertising / bleCommand / compactState) for the simulator BLE bridge (src/ble/sim.ts).
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import {
	CHANNELS_PER_MODULE,
	DRIVE_DEFAULTS,
	Engine,
	channelVf,
	driveGain,
	type DriveConfig,
	type DrivePower,
	MAX_MODULES,
	PANEL_LED_DEFAULTS,
	PROTOCOL_VERSION,
	RADIO_DEFAULTS,
	type ClientMsg,
	type Color,
	type DeviceConfig,
	type DeviceInfo,
	type DeviceState,
	type EngineState,
	type ModuleInfo,
	type OutputResult,
	type PanelLedConfig,
	type RadioConfig,
	type RadioMode,
	type RadioRequest,
	type RadioStatus,
	type WakeReason,
	type Scene,
	type Schedule,
	type ServerMsg,
	type StatePatch,
	type TimeInfo,
	type TimeSet,
} from '@aqualight/shared';
import { BLE_NAME_PREFIX, type CompactState } from '../ble/gatt';
import { logger } from '../log';
import { readJson, writeJsonAtomic } from '../util/fs';
import { SIM_VIN_DEFAULT, SimDrive } from './drive-sim';
import { defaultScenes, type SimProfile } from './profiles';
import { localPosixTz, localTod } from './tz';
import {
	ValidationError,
	validateConfig,
	validateRadioRequest,
	validateScenes,
	validateSchedule,
	validateStatePatch,
	validateSubscribe,
	validateTimeSet,
	validateWifi,
} from './validate';

const MAX_BODY = 32 * 1024;
const FW = '0.1.0-sim';
const AMBIENT_C = 24;
/** Driver board heating: deg C above ambient per watt of LED load on that board. */
const C_PER_W = 0.55;
const THERMAL_TAU_S = 60;
const IDENTIFY_MS = 1800;
const REBOOT_MS = 1500;

type LastChange = DeviceState['lastChange'];
type Button = 'power' | 'mode' | 'up' | 'down';

interface Persisted {
	config: DeviceConfig;
	schedule: Schedule;
	scenes: Scene[];
	sceneIndex: number;
	state: Omit<EngineState, 'preview'>;
	timeOffsetMs: number;
	timeSource: TimeInfo['source'];
}

export interface SimDeviceOptions {
	index: number;
	profile: SimProfile;
	/** 0 = random free port. */
	port: number;
	host?: string;
	/** Folder for <id>.json state files. */
	dataDir: string;
	/** Force this radio mode at start (default: the saved config, else 'wifi' so the demo stays live). */
	radioMode?: RadioMode;
	/** Awake window length in ms, overriding radio.awakeMin minutes (tests, demos). */
	awakeMs?: number;
	/** Rev F tanks: simulated adapter voltage (default 15 V; 12 = a 12 V adapter). */
	vin?: number;
}

/** Radio config for sims without one saved: like RADIO_DEFAULTS but Wi-Fi always on. */
export const SIM_RADIO_DEFAULTS: RadioConfig = { ...RADIO_DEFAULTS, mode: 'wifi' };

class HttpError extends Error {
	constructor(
		public status: number,
		message: string,
	) {
		super(message);
	}
}

const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const r4c = (c: Color): Color => ({ r: r4(c.r), g: r4(c.g), b: r4(c.b), w: r4(c.w), ww: r4(c.ww ?? 0) });

export class SimDevice {
	readonly id: string;
	readonly mac: string;
	readonly host: string;
	private log;
	private server: Server | null = null;
	private wss = new WebSocketServer({ noServer: true });
	private engine!: Engine;
	private scenes: Scene[] = [];
	private sceneIndex = -1;
	private lastChange: LastChange = 'boot';
	private timeOffsetMs = 0;
	private timeSource: TimeInfo['source'] = 'ntp';
	private bootMs = Date.now();
	private rebootingUntil = 0;
	private identifyStart = -Infinity;
	private temps: number[] = [];
	private drives: SimDrive[] = Array.from({ length: MAX_MODULES }, () => new SimDrive());
	private power: (DrivePower | null)[] = new Array(MAX_MODULES).fill(null);
	private vin = SIM_VIN_DEFAULT;
	private out: OutputResult = { duties: [], pwm: [], powerW: 0, limitScale: 1 };
	private thermalLimited = false;
	private lastFrame = performance.now();
	private tickTimer: NodeJS.Timeout | null = null;
	private frameTimer: NodeJS.Timeout | null = null;
	private saveTimer: NodeJS.Timeout | null = null;
	private actualPort = 0;
	// radio
	private wifiUp = true;
	private hotspot = false;
	private wakeReason: WakeReason = 'boot';
	private sleepAt = 0;
	private sleepTimer: NodeJS.Timeout | null = null;
	private panelBleUntil = 0;
	private awakeHolders = new Set<WebSocket>();
	private quiet = new Set<WebSocket>();

	constructor(private opts: SimDeviceOptions) {
		const n = opts.index + 1;
		const tail = n.toString(16).padStart(6, '0');
		this.mac = `02:a1:5e:${tail.slice(0, 2)}:${tail.slice(2, 4)}:${tail.slice(4, 6)}`;
		this.id = `al-${this.mac.replaceAll(':', '')}`;
		this.host = `aqualight-${tail}`;
		this.log = logger(`sim ${this.id}`);
		this.vin = opts.vin ?? SIM_VIN_DEFAULT;
	}

	/** Driver rev F (regulated strip rail) on every module of this tank. */
	get regulated(): boolean {
		return this.opts.profile.driver === 'regulated';
	}

	/** Simulated adapter voltage (rev F tanks). */
	get inputVolts(): number {
		return this.vin;
	}

	/** Change the simulated adapter voltage (0..36 V): 12 = 12 V adapter, < 9 = under-voltage fault. */
	setInputVolts(v: number): void {
		this.vin = Math.max(0, Math.min(36, v));
		this.changed();
	}

	/** BLE name: AquaLight- + the last 3 MAC bytes. */
	get bleName(): string {
		return BLE_NAME_PREFIX + this.mac.replaceAll(':', '').slice(-6).toUpperCase();
	}

	/** Wi-Fi up (HTTP / WS reachable). */
	get awake(): boolean {
		return this.wifiUp;
	}

	get port(): number {
		return this.actualPort;
	}

	get url(): string {
		return `http://127.0.0.1:${this.actualPort}`;
	}

	get name(): string {
		return this.engine.cfg.name;
	}

	private get statePath(): string {
		return join(this.opts.dataDir, `${this.id}.json`);
	}

	// ------------------------------------------------------------ lifecycle
	async start(): Promise<void> {
		await this.load();
		this.temps = new Array(MAX_MODULES).fill(AMBIENT_C);
		this.bootMs = Date.now();
		this.runTick();
		this.startFrames();
		this.runFrame(); // outputs are valid before the first request
		const server = createServer((req, res) => void this.handle(req, res));
		// Wi-Fi asleep: the tank is not on the network, so drop every connection at once
		server.on('connection', (socket) => {
			if (!this.wifiUp) socket.destroy();
		});
		server.on('upgrade', (req, socket, head) => {
			const path = (req.url ?? '').split('?')[0];
			if (path !== '/ws' || this.rebooting || !this.wifiUp) {
				socket.destroy();
				return;
			}
			this.wss.handleUpgrade(req, socket, head, (ws) => this.onSocket(ws));
		});
		await new Promise<void>((resolve, reject) => {
			server.once('error', reject);
			server.listen(this.opts.port, this.opts.host ?? '127.0.0.1', () => resolve());
		});
		this.server = server;
		this.actualPort = (server.address() as AddressInfo).port;
		this.startRadio();
	}

	async stop(): Promise<void> {
		if (this.sleepTimer) clearTimeout(this.sleepTimer);
		this.sleepTimer = null;
		if (this.tickTimer) clearTimeout(this.tickTimer);
		if (this.frameTimer) clearInterval(this.frameTimer);
		this.tickTimer = this.frameTimer = null;
		for (const ws of this.wss.clients) ws.terminate();
		this.wss.close();
		if (this.saveTimer) {
			clearTimeout(this.saveTimer);
			this.saveTimer = null;
		}
		await this.save();
		const server = this.server;
		this.server = null;
		if (server) {
			server.closeAllConnections();
			await new Promise<void>((resolve) => server.close(() => resolve()));
		}
	}

	private async load(): Promise<void> {
		let saved: Persisted | undefined;
		try {
			saved = await readJson<Persisted>(this.statePath);
		} catch (err) {
			this.log.warn(`ignoring corrupt state file ${this.statePath}: ${(err as Error).message}`);
		}
		let config: DeviceConfig;
		let schedule: Schedule;
		let scenes: Scene[];
		try {
			config = saved ? validateConfig(saved.config) : this.opts.profile.config(localPosixTz());
			config = { ...config, radio: { ...(config.radio ?? SIM_RADIO_DEFAULTS), ...(this.opts.radioMode ? { mode: this.opts.radioMode } : {}) }, panelLeds: config.panelLeds ?? PANEL_LED_DEFAULTS, drive: config.drive ?? { ...DRIVE_DEFAULTS } };
			schedule = saved ? validateSchedule(saved.schedule) : this.opts.profile.schedule();
			scenes = saved?.scenes ? validateScenes(saved.scenes) : defaultScenes(config);
		} catch (err) {
			this.log.warn(`saved state invalid (${(err as Error).message}); using defaults`);
			config = { ...this.opts.profile.config(localPosixTz()), radio: { ...SIM_RADIO_DEFAULTS, ...(this.opts.radioMode ? { mode: this.opts.radioMode } : {}) }, panelLeds: PANEL_LED_DEFAULTS, drive: { ...DRIVE_DEFAULTS } };
			schedule = this.opts.profile.schedule();
			scenes = defaultScenes(config);
			saved = undefined;
		}
		this.scenes = scenes;
		this.sceneIndex = saved && saved.sceneIndex < scenes.length ? (saved.sceneIndex ?? -1) : -1;
		this.lastChange = 'boot';
		this.engine = new Engine(config, schedule, saved ? { ...saved.state, preview: null } : undefined);
		this.timeOffsetMs = saved?.timeOffsetMs ?? 0;
		this.timeSource = saved?.timeSource ?? 'ntp';
	}

	private snapshot(): Persisted {
		const st = this.engine.state;
		const { preview, ...rest } = st;
		return {
			config: this.engine.cfg,
			schedule: this.engine.schedule,
			scenes: this.scenes,
			sceneIndex: this.sceneIndex,
			state: { ...rest, mode: preview ? preview.prevMode : st.mode },
			timeOffsetMs: this.timeOffsetMs,
			timeSource: this.timeSource,
		};
	}

	private async save(): Promise<void> {
		if (!this.engine) return;
		try {
			await writeJsonAtomic(this.statePath, this.snapshot());
		} catch (err) {
			this.log.error('save failed', err);
		}
	}

	private scheduleSave(): void {
		if (this.saveTimer) return;
		this.saveTimer = setTimeout(() => {
			this.saveTimer = null;
			void this.save();
		}, 300);
	}

	// ------------------------------------------------------------ clock + engine loop
	private epochMs(): number {
		return Date.now() + this.timeOffsetMs;
	}

	timeInfo(): TimeInfo {
		const epoch = Math.floor(this.epochMs() / 1000);
		const tz = this.engine.cfg.tz;
		return { epoch, tz, tod: localTod(tz, epoch), valid: true, source: this.timeSource };
	}

	private todNow(): number {
		return localTod(this.engine.cfg.tz, this.epochMs() / 1000);
	}

	private runTick(): void {
		this.engine.tick(this.todNow(), performance.now());
		this.tickTimer = setTimeout(() => this.runTick(), this.engine.cfg.tickMs);
	}

	private startFrames(): void {
		if (this.frameTimer) clearInterval(this.frameTimer);
		const hz = Math.min(50, Math.max(20, this.engine.cfg.frameHz));
		this.lastFrame = performance.now();
		this.frameTimer = setInterval(() => this.runFrame(), 1000 / hz);
	}

	private runFrame(): void {
		const now = performance.now();
		const dtMs = Math.min(500, now - this.lastFrame);
		this.lastFrame = now;
		const eng = this.engine;
		eng.frame(dtMs, now / 1000);
		// identify: blink every strip 3 times (on / off 300 ms) over the engine output
		const since = now - this.identifyStart;
		if (since >= 0 && since < IDENTIFY_MS) {
			const on = Math.floor(since / 300) % 2 === 0;
			for (let s = 0; s < eng.rendered.length; s++) eng.rendered[s] = on ? { r: 1, g: 1, b: 1, w: 1, ww: 1 } : { r: 0, g: 0, b: 0, w: 0, ww: 0 };
		}
		const present = this.presentModules();
		const maxTemp = Math.max(...this.temps.slice(0, present));
		const cfg = eng.cfg;
		const reg = this.regulated;
		const dcfg = this.driveCfg;
		let moduleV: (number | null)[] | undefined;
		if (reg) {
			for (let m = 0; m < present; m++) {
				const f = this.drives[m].step(dcfg, this.vin, dtMs);
				if (f === 'none') this.event('drive', `module ${m}: strip power on`);
				else if (f) this.event('drive', `module ${m}: ${f} fault, strip power off (vin ${this.vin.toFixed(1)} V)`);
			}
			// the engine gets the measured rail voltage (0.05 V resolution, as the firmware's hysteresis)
			moduleV = Array.from({ length: MAX_MODULES }, (_, m) => (m < present ? Math.round(this.drives[m].vout * 20) / 20 : null));
		}
		const out = eng.outputs(maxTemp, present * CHANNELS_PER_MODULE, moduleV);
		// per-module load; rev F: a module with its rail off keeps its channels dark
		const watts = new Array<number>(MAX_MODULES).fill(0);
		const amps = new Array<number>(MAX_MODULES).fill(0);
		cfg.strips.forEach((s, i) => {
			out.duties[i] = (out.duties[i] ?? []).map((d, k) => {
				const ch = s.channels[k] ?? 0;
				const m = Math.floor(ch / CHANNELS_PER_MODULE);
				if (m >= MAX_MODULES) return d;
				if (reg && !this.drives[m].enabled) {
					if (ch < out.pwm.length) out.pwm[ch] = 0;
					return 0;
				}
				const a = s.fullCurrentA[k] ?? 0;
				if (reg) {
					const v = moduleV![m] ?? cfg.supplyV;
					const cur = d * a * driveGain(v, channelVf(s.type, k));
					amps[m] += cur;
					watts[m] += cur * v;
				} else watts[m] += d * a * cfg.supplyV;
				return d;
			});
		});
		if (reg) {
			for (let m = 0; m < MAX_MODULES; m++) this.power[m] = m < present ? this.drives[m].telemetry(dcfg, this.vin, amps[m]) : null;
			out.powerW = watts.reduce((a, b) => a + b, 0);
		}
		this.out = out;
		this.updateTemps(watts, present, dtMs / 1000);
		const limited = maxTemp > eng.cfg.thermalDerateC;
		if (limited !== this.thermalLimited) {
			this.thermalLimited = limited;
			this.event('thermal', limited ? `derating at ${maxTemp.toFixed(1)} C` : 'temperature normal');
		}
	}

	/** First-order thermal model: each board approaches ambient + (load watts + regulator losses) x C_PER_W. */
	private updateTemps(watts: number[], present: number, dtS: number): void {
		const a = 1 - Math.exp(-dtS / THERMAL_TAU_S);
		for (let m = 0; m < present; m++) {
			const p = this.power[m];
			const loss = p && p.pin !== null && p.pout !== null ? p.pin - p.pout : 0;
			this.temps[m] += (AMBIENT_C + (watts[m] + 4 * loss) * C_PER_W - this.temps[m]) * a;
		}
	}

	private presentModules(): number {
		let maxCh = 0;
		for (const s of this.engine.cfg.strips) for (const c of s.channels) maxCh = Math.max(maxCh, c);
		return Math.min(MAX_MODULES, Math.floor(maxCh / CHANNELS_PER_MODULE) + 1);
	}

	private modules(): ModuleInfo[] {
		const present = this.presentModules();
		return Array.from({ length: MAX_MODULES }, (_, index) => ({
			index,
			addr: 0x40 + index,
			present: index < present,
			tempC: index < present ? Math.round(this.temps[index] * 10) / 10 : null,
			...(index < present ? { kind: this.regulated ? ('regulated' as const) : ('fixed' as const) } : {}),
			...(index < present && this.regulated ? { power: this.power[index] ?? this.drives[index].power(this.driveCfg, this.vin) } : {}),
		}));
	}

	private get rebooting(): boolean {
		return Date.now() < this.rebootingUntil;
	}

	// ------------------------------------------------------------ API model
	info(): DeviceInfo {
		const modules = this.modules();
		return {
			id: this.id,
			name: this.engine.cfg.name,
			model: 'aqualight-sim',
			fw: FW,
			hw: 'sim',
			protocol: PROTOCOL_VERSION,
			mac: this.mac,
			ip: '127.0.0.1',
			host: this.host,
			channels: modules.filter((m) => m.present).length * CHANNELS_PER_MODULE,
			modules,
			ble: this.bleAdvertising(),
			uptimeS: Math.floor((Date.now() - this.bootMs) / 1000),
			radio: this.radioStatus(),
		};
	}

	state(): DeviceState {
		const eng = this.engine;
		const st = eng.state;
		return {
			power: st.power,
			mode: st.mode,
			master: st.master,
			effectsEnabled: st.effectsEnabled,
			effectsLevel: st.effectsLevel,
			static: st.static,
			staticEffect: st.staticEffect,
			preview: st.preview ? { tod: st.preview.tod, speed: st.preview.speed, timeoutS: st.preview.timeoutS, simTod: r4(st.preview.simTod) } : null,
			time: this.timeInfo(),
			strips: eng.cfg.strips.map((s, i) => ({
				id: s.id,
				current: r4c(eng.rendered[s.id]),
				target: r4c(eng.targets[s.id]),
				duty: (this.out.duties[i] ?? []).map(r4),
			})),
			modules: this.modules(),
			powerW: Math.round(this.out.powerW * 100) / 100,
			limitScale: r4(this.out.limitScale),
			scheduleName: eng.schedule.name,
			sceneIndex: this.sceneIndex,
			lastChange: this.lastChange,
			rssi: -48 - this.opts.index * 6,
			uptimeS: Math.floor((Date.now() - this.bootMs) / 1000),
		};
	}

	/** Apply a state patch. `scene` selects a stored scene (static mode, its colors + effect). */
	patchState(p: StatePatch, by: LastChange = 'app'): DeviceState {
		if (p.scene !== undefined && !this.scenes[p.scene]) throw new ValidationError(`scene: no scene ${p.scene} (${this.scenes.length} stored)`);
		const { scene, ...rest } = p;
		const eng = this.engine;
		if (scene !== undefined) {
			const sc = this.scenes[scene];
			eng.state.static = [];
			eng.patch({ static: sc.strips, staticEffect: sc.effect, mode: 'static' }, performance.now());
			this.sceneIndex = scene;
		}
		eng.patch(rest, performance.now());
		if (scene === undefined && (rest.static !== undefined || rest.staticEffect !== undefined)) this.sceneIndex = -1;
		if (eng.state.mode !== 'static') this.sceneIndex = -1;
		this.lastChange = by;
		eng.tick(this.todNow(), performance.now());
		this.scheduleSave();
		this.changed();
		return this.state();
	}

	setScenes(scenes: Scene[]): void {
		this.scenes = scenes;
		if (this.sceneIndex >= scenes.length) this.sceneIndex = -1;
		this.lastChange = 'app';
		this.scheduleSave();
	}

	/**
	 * Simulated front-panel button (sim-only endpoint POST /api/sim/button), mapped per PROTOCOL.md.
	 * Sets lastChange = 'panel' and sends a `button` event.
	 */
	pressButton(button: Button, long = false): DeviceState {
		const st = this.engine.state;
		const step = (d: number) => Math.round(Math.min(1, Math.max(0, st.master + d)) * 100) / 100;
		switch (button) {
			case 'power':
				this.patchState(long ? { power: false, mode: 'off' } : { power: !st.power }, 'panel');
				break;
			case 'mode':
				if (long) this.patchState({ effectsEnabled: !st.effectsEnabled }, 'panel');
				else {
					// Schedule -> Scene 1 ... Scene N -> Schedule
					const next = st.mode === 'static' && this.sceneIndex >= 0 ? this.sceneIndex + 1 : st.mode === 'schedule' ? 0 : this.scenes.length;
					this.patchState(next < this.scenes.length ? { scene: next, power: true } : { mode: 'schedule', power: true }, 'panel');
				}
				break;
			case 'up':
				this.patchState({ master: step(long ? 0.02 : 0.1) }, 'panel');
				break;
			case 'down':
				this.patchState({ master: step(long ? -0.02 : -0.1) }, 'panel');
				break;
		}
		this.event('button', `${button}${long ? ' long' : ''}`);
		return this.state();
	}

	setTime(t: TimeSet): TimeInfo {
		this.timeOffsetMs = t.epoch * 1000 - Date.now();
		this.timeSource = 'api';
		if (t.tz !== undefined) this.engine.cfg = { ...this.engine.cfg, tz: t.tz };
		this.engine.tick(this.todNow(), performance.now());
		this.scheduleSave();
		return this.timeInfo();
	}

	/** Publish a schedule: applied at once and the device switches to schedule mode. */
	setSchedule(s: Schedule): void {
		this.engine.setSchedule(s);
		this.engine.patch({ mode: 'schedule' }, performance.now());
		this.sceneIndex = -1;
		this.lastChange = 'app';
		this.engine.tick(this.todNow(), performance.now());
		this.scheduleSave();
		this.changed();
		this.event('schedule', `schedule "${s.name}" applied`);
	}

	setConfig(c: DeviceConfig): void {
		const hzChanged = c.frameHz !== this.engine.cfg.frameHz;
		const prevMode = this.radioCfg.mode;
		this.engine.setConfig({ ...c, radio: c.radio ?? this.radioCfg, panelLeds: c.panelLeds ?? this.panelLedsCfg, drive: c.drive ?? this.driveCfg });
		if (hzChanged) this.startFrames();
		this.engine.tick(this.todNow(), performance.now());
		this.scheduleSave();
		this.changed();
		this.event('config', 'config saved');
		if (this.radioCfg.mode !== prevMode) {
			if (this.radioCfg.mode === 'wifi') this.wakeWifi('always', 0);
			else this.arm(this.windowMs());
		}
	}

	identify(): void {
		this.identifyStart = performance.now();
	}

	reboot(): void {
		setTimeout(() => {
			void this.save();
			for (const ws of this.wss.clients) ws.close(1012, 'reboot');
			this.rebootingUntil = Date.now() + REBOOT_MS;
			const st = this.snapshot();
			this.engine = new Engine(st.config, st.schedule, { ...st.state, preview: null });
			this.bootMs = Date.now() + REBOOT_MS;
			this.identifyStart = -Infinity;
			this.awakeHolders.clear();
			this.startRadio();
			this.log.info('rebooting (simulated)');
		}, 100);
	}

	// ------------------------------------------------------------ radio
	get radioCfg(): RadioConfig {
		return this.engine.cfg.radio ?? SIM_RADIO_DEFAULTS;
	}

	/** Drive voltage config (rev F; stored and returned on every tank, like the firmware). */
	get driveCfg(): DriveConfig {
		return this.engine.cfg.drive ?? DRIVE_DEFAULTS;
	}

	/** Panel LED config (the sim has no LEDs; stored and returned like the firmware). */
	get panelLedsCfg(): PanelLedConfig {
		return this.engine.cfg.panelLeds ?? PANEL_LED_DEFAULTS;
	}

	private windowMs(min?: number): number {
		return this.opts.awakeMs ?? (min ?? this.radioCfg.awakeMin) * 60_000;
	}

	/** Boot: mode 'wifi' = always up; otherwise up for the boot window. */
	private startRadio(): void {
		this.panelBleUntil = 0;
		this.hotspot = false;
		if (this.radioCfg.mode === 'wifi') this.wakeWifi('always', 0);
		else this.wakeWifi('boot', this.windowMs());
	}

	/** (Re)start the sleep countdown. No-op in mode 'wifi' or while an awake:true client holds Wi-Fi. */
	private arm(ms: number): void {
		if (this.sleepTimer) clearTimeout(this.sleepTimer);
		this.sleepTimer = null;
		this.sleepAt = 0;
		if (!this.wifiUp || this.radioCfg.mode === 'wifi' || this.awakeHolders.size) return;
		this.sleepAt = Date.now() + ms;
		this.sleepTimer = setTimeout(() => {
			this.sleepTimer = null;
			if (!this.awakeHolders.size && this.radioCfg.mode !== 'wifi') this.sleepWifi();
		}, ms);
	}

	/** An interactive request: restarts the awake window. */
	private touch(): void {
		if (this.wifiUp && this.radioCfg.mode !== 'wifi' && !this.awakeHolders.size) this.arm(this.windowMs());
	}

	private wakeWifi(reason: WakeReason, ms: number, hotspot = false): void {
		const was = this.wifiUp;
		this.wifiUp = true;
		this.hotspot = hotspot || (this.hotspot && was);
		this.wakeReason = this.radioCfg.mode === 'wifi' && !hotspot ? 'always' : reason;
		this.arm(ms);
		if (!was) this.log.info(`Wi-Fi awake (${reason})`);
		this.event('radio', hotspot ? 'hotspot' : `wake:${reason}`);
	}

	private sleepWifi(): void {
		if (this.sleepTimer) clearTimeout(this.sleepTimer);
		this.sleepTimer = null;
		this.sleepAt = 0;
		this.hotspot = false;
		if (this.radioCfg.mode === 'wifi') {
			this.wakeReason = 'always';
			return;
		}
		if (!this.wifiUp) return;
		this.event('radio', 'sleep');
		this.wifiUp = false;
		this.wakeReason = 'none';
		this.awakeHolders.clear();
		for (const ws of this.wss.clients) ws.terminate();
		this.server?.closeAllConnections();
		this.log.info('Wi-Fi asleep');
	}

	/** POST /api/radio, WS / BLE {"type":"radio"}. */
	radioRequest(r: RadioRequest): RadioStatus {
		if (r.op === 'wake') this.wakeWifi('app', this.windowMs(r.min));
		else if (r.op === 'hotspot') this.wakeWifi('app', this.windowMs(r.min), true);
		else setImmediate(() => this.sleepWifi()); // after the reply is out
		return this.radioStatus();
	}

	/** Panel POWER + MODE held 3 s: Wi-Fi + BLE for awakeMin. */
	panelWake(): void {
		this.panelBleUntil = Date.now() + this.windowMs();
		this.wakeWifi('panel', this.windowMs());
		this.event('button', 'power+mode long');
	}

	radioStatus(): RadioStatus {
		const c = this.radioCfg;
		return {
			mode: c.mode,
			network: c.network,
			wifi: !this.wifiUp ? 'off' : this.hotspot ? 'hotspot' : 'station',
			ble: this.bleAdvertising(),
			bleClients: 0,
			sleepInS: this.sleepAt ? Math.max(0, Math.ceil((this.sleepAt - Date.now()) / 1000)) : -1,
			wake: this.wakeReason,
			apClients: 0,
		};
	}

	/** BLE advertising now (mode 'ble', or during a panel wake). */
	bleAdvertising(): boolean {
		return this.radioCfg.mode === 'ble' || Date.now() < this.panelBleUntil;
	}

	/** State change by the app / panel / a schedule or config save: push one state to hz 0 clients. */
	private changed(): void {
		if (!this.quiet.size) return;
		const data = JSON.stringify({ type: 'state', data: this.state() } satisfies ServerMsg);
		for (const ws of this.quiet) if (ws.readyState === WebSocket.OPEN) ws.send(data);
	}

	/** The compact BLE `state` characteristic. */
	compactState(): CompactState {
		const st = this.engine.state;
		const r3 = (x: number) => Math.round(x * 1000) / 1000;
		return {
			p: st.power ? 1 : 0,
			m: st.mode,
			b: Math.round(st.master * 100) / 100,
			e: st.effectsEnabled ? 1 : 0,
			tod: Math.floor(st.preview ? st.preview.simTod : this.todNow()),
			c: this.engine.cfg.strips.map((s) => {
				const c = this.engine.rendered[s.id];
				return [r3(c.r), r3(c.g), r3(c.b), r3(c.w), r3(c.ww ?? 0)];
			}),
		};
	}

	/** One JSON ClientMsg written to the BLE `cmd` characteristic. Throws on errors. */
	bleCommand(raw: unknown): void {
		if (!this.bleAdvertising()) throw new Error('not connectable (BLE off)');
		this.command(raw as ClientMsg);
	}

	/** Shared WS / BLE command handling (except subscribe). Returns the op name. Interactive ops restart the awake window. */
	private command(msg: ClientMsg): string {
		const op = typeof msg?.type === 'string' ? msg.type : 'unknown';
		if (op !== 'hello' && op !== 'subscribe') this.touch();
		switch (msg.type) {
			case 'hello':
				break;
			case 'state':
				this.patchState(validateStatePatch(msg.data));
				break;
			case 'time':
				this.setTime(validateTimeSet(msg.data));
				break;
			case 'identify':
				this.identify();
				break;
			case 'radio':
				this.radioRequest(validateRadioRequest(msg));
				break;
			default:
				throw new ValidationError(`unknown op: ${op}`);
		}
		return op;
	}

	// ------------------------------------------------------------ WebSocket
	private broadcast(msg: ServerMsg): void {
		const data = JSON.stringify(msg);
		for (const ws of this.wss.clients) if (ws.readyState === WebSocket.OPEN) ws.send(data);
	}

	private event(event: Extract<ServerMsg, { type: 'event' }>['event'], detail: string): void {
		this.broadcast({ type: 'event', event, detail });
	}

	private onSocket(ws: WebSocket): void {
		const send = (m: ServerMsg) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify(m));
		let timer: NodeJS.Timeout | null = null;
		const setRate = (hz: number) => {
			if (timer) clearInterval(timer);
			timer = null;
			if (hz > 0) {
				this.quiet.delete(ws);
				timer = setInterval(() => send({ type: 'state', data: this.state() }), 1000 / hz);
			} else this.quiet.add(ws);
		};
		const release = () => {
			if (this.awakeHolders.delete(ws) && !this.awakeHolders.size) this.arm(this.windowMs());
		};
		send({ type: 'info', data: this.info() });
		send({ type: 'state', data: this.state() });
		setRate(5);
		ws.on('close', () => {
			if (timer) clearInterval(timer);
			this.quiet.delete(ws);
			release();
		});
		ws.on('error', () => undefined);
		ws.on('message', (raw) => {
			let op = 'unknown';
			try {
				const msg = JSON.parse(raw.toString()) as ClientMsg;
				op = typeof msg?.type === 'string' ? msg.type : 'unknown';
				if (msg.type === 'subscribe') {
					const sub = validateSubscribe(msg);
					setRate(sub.hz);
					if (sub.awake) {
						this.awakeHolders.add(ws);
						this.arm(0); // held: no sleep pending
					} else release();
				} else this.command(msg);
				send({ type: 'ack', op, ok: true });
				if (op === 'state' || op === 'time') send({ type: 'state', data: this.state() });
			} catch (err) {
				send({ type: 'ack', op, ok: false, error: err instanceof SyntaxError ? 'invalid JSON' : (err as Error).message });
			}
		});
	}

	// ------------------------------------------------------------ HTTP
	private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
		res.setHeader('Access-Control-Allow-Origin', '*');
		res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
		res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
		const json = (status: number, body: unknown) => {
			const data = JSON.stringify(body);
			res.writeHead(status, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data), 'Cache-Control': 'no-store' });
			res.end(data);
		};
		try {
			if (this.rebooting) throw new HttpError(503, 'rebooting');
			if (req.method === 'OPTIONS') {
				res.writeHead(204).end();
				return;
			}
			const path = (req.url ?? '/').split('?')[0];
			const route = `${req.method} ${path}`;
			if (route !== 'GET /api/info' && route !== 'GET /api/state') this.touch();
			switch (route) {
				case 'GET /':
					return this.statusPage(res);
				case 'GET /api/info':
					return json(200, this.info());
				case 'GET /api/state':
					return json(200, this.state());
				case 'POST /api/state':
					return json(200, this.patchState(validateStatePatch(await readBody(req))));
				case 'GET /api/config':
					return json(200, this.engine.cfg);
				case 'PUT /api/config':
					this.setConfig(validateConfig(await readBody(req), this.radioCfg, this.panelLedsCfg, this.driveCfg));
					return json(200, this.engine.cfg);
				case 'GET /api/schedule':
					return json(200, this.engine.schedule);
				case 'PUT /api/schedule': {
					const raw = await readRaw(req);
					this.setSchedule(validateSchedule(parseJson(raw)));
					return json(200, { ok: true, bytes: raw.length });
				}
				case 'GET /api/scenes':
					return json(200, this.scenes);
				case 'PUT /api/scenes':
					this.setScenes(validateScenes(await readBody(req)));
					return json(200, { ok: true });
				case 'POST /api/sim/button': {
					const b = (await readBody(req)) as { button?: unknown; long?: unknown } | null;
					if (!b || !['power', 'mode', 'up', 'down'].includes(b.button as string)) throw new ValidationError('button: must be power, mode, up or down');
					return json(200, this.pressButton(b.button as Button, b.long === true));
				}
				case 'POST /api/sim/vin': {
					const b = (await readBody(req)) as { vin?: unknown } | null;
					if (!b || typeof b.vin !== 'number' || !Number.isFinite(b.vin)) throw new ValidationError('vin: expected a number (volts)');
					this.setInputVolts(b.vin);
					return json(200, { ok: true, vin: this.vin });
				}
				case 'GET /api/time':
					return json(200, this.timeInfo());
				case 'POST /api/time':
					return json(200, this.setTime(validateTimeSet(await readBody(req))));
				case 'POST /api/wifi':
					validateWifi(await readBody(req));
					return json(200, { ok: true });
				case 'GET /api/radio':
					return json(200, this.radioStatus());
				case 'POST /api/radio':
					return json(200, this.radioRequest(validateRadioRequest(await readBody(req))));
				case 'POST /api/identify':
					this.identify();
					return json(200, { ok: true });
				case 'POST /api/reboot':
					this.reboot();
					return json(200, { ok: true });
			}
			const known = ['/', '/api/info', '/api/state', '/api/config', '/api/schedule', '/api/scenes', '/api/sim/button', '/api/sim/vin', '/api/time', '/api/wifi', '/api/radio', '/api/identify', '/api/reboot'];
			throw new HttpError(known.includes(path) ? 405 : 404, known.includes(path) ? 'method not allowed' : 'not found');
		} catch (err) {
			if (err instanceof HttpError) json(err.status, { error: err.message });
			else if (err instanceof ValidationError) json(400, { error: err.message });
			else {
				this.log.error(`${req.method} ${req.url} failed`, err);
				json(500, { error: 'internal error' });
			}
		}
	}

	private statusPage(res: ServerResponse): void {
		const i = this.info();
		const s = this.state();
		const esc = (v: string) => v.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
		const html = `<!doctype html><meta charset="utf-8"><title>${esc(i.name)}</title>
<style>body{font:15px system-ui;margin:2rem;max-width:40rem}td{padding:.2rem .8rem .2rem 0}</style>
<h1>${esc(i.name)}</h1><p>Simulated AquaLight brain (${esc(i.id)}, fw ${esc(i.fw)})</p>
<table><tr><td>Mode</td><td>${s.power ? s.mode : 'power off'}</td></tr><tr><td>Schedule</td><td>${esc(s.scheduleName)}</td></tr>
<tr><td>Power</td><td>${s.powerW} W</td></tr><tr><td>Local time</td><td>${new Date(s.time.tod * 1000).toISOString().slice(11, 19)}</td></tr>
<tr><td>Strips</td><td>${this.engine.cfg.strips.length}</td></tr></table><p>API: <code>/api/info</code>, <code>/api/state</code>, <code>/ws</code></p>`;
		res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(html);
	}
}

function readRaw(req: IncomingMessage): Promise<string> {
	return new Promise((resolve, reject) => {
		const chunks: Buffer[] = [];
		let size = 0;
		req.on('data', (c: Buffer) => {
			size += c.length;
			if (size > MAX_BODY) {
				reject(new HttpError(413, `body larger than ${MAX_BODY} bytes`));
				req.resume();
				return;
			}
			chunks.push(c);
		});
		req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
		req.on('error', reject);
	});
}

function parseJson(raw: string): unknown {
	try {
		return JSON.parse(raw);
	} catch {
		throw new HttpError(400, 'invalid JSON body');
	}
}

async function readBody(req: IncomingMessage): Promise<unknown> {
	return parseJson(await readRaw(req));
}
