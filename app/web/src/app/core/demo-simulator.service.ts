import { Injectable } from '@angular/core';
import type { DeviceTransport, PanelButton, RadioResult } from './transport/device-transport';
import {
	DAY,
	DRIVE_DEFAULTS,
	type DeviceConfig,
	type DrivePower,
	type ModuleInfo,
	channelVf,
	driveGain,
	driveTarget,
	type DeviceInfo,
	type DeviceState,
	Engine,
	type KnownDevice,
	type Keyframe,
	PROTOCOL_VERSION,
	PANEL_LED_DEFAULTS,
	RADIO_DEFAULTS,
	type RadioRequest,
	type RadioStatus,
	type WakeReason,
	type Scene,
	type Schedule,
	type StatePatch,
	type TimeInfo,
	type TimeSet,
	defaultConfig,
	defaultSchedule,
	makeStrip,
} from './shared';
import { browserTz } from './tz';

const LS_KEY = 'aqualight.demo';
const FRAME_MS = 50;
const PUBLISH_MS = 250;

interface SimTank {
	info: DeviceInfo;
	engine: Engine;
	/** Device clock offset vs the PC clock (s). Demo tanks start a little off so "Sync time" means something. */
	clockOffsetS: number;
	tz: string;
	timeValid: boolean;
	scenes: Scene[];
	sceneIndex: number;
	lastChange: 'app' | 'panel' | 'boot';
	startedMs: number;
	radio: SimRadio;
	/** Driver rev F (regulated strip rail, power readings) instead of rev E. */
	regulated: boolean;
}

/** Demo rev F tank: 15 V adapter, ~95 % regulator efficiency. */
const DEMO_VIN = 15;

/** Simulated radio window: what Wi-Fi does now and until when (0 = no sleep pending). */
interface SimRadio {
	wifi: RadioStatus['wifi'];
	until: number;
	wake: WakeReason;
}

/** Demo tanks stay reachable: their default radio mode is 'wifi' (Wi-Fi always on). */
const DEMO_RADIO = { ...RADIO_DEFAULTS, mode: 'wifi' as const };

interface Saved {
	[id: string]: { config: DeviceConfig; schedule: Schedule; clockOffsetS: number; tz: string; scenes?: Scene[] };
}

const h = (hh: number, mm = 0) => hh * 3600 + mm * 60;

function idleRadio(mode: RadioStatus['mode']): SimRadio {
	return mode === 'wifi' ? { wifi: 'station', until: 0, wake: 'always' } : { wifi: 'off', until: 0, wake: 'none' };
}

function plantedSchedule(): Schedule {
	const k = (t: number, r: number, g: number, b: number, w: number, i: number): Keyframe => ({ t, c: { r, g, b, w, ww: 0 }, i, ease: 'smooth' });
	return {
		version: 1,
		name: 'Planted day',
		transitionMs: 2000,
		timelines: [
			{
				strip: 0,
				keys: [k(h(0), 0, 0.01, 0.08, 0, 0.15), k(h(7), 1, 0.4, 0.1, 0, 0.4), k(h(9), 1, 0.8, 0.5, 0.6, 0.9), k(h(13), 1, 0.85, 0.6, 1, 1), k(h(18), 1, 0.55, 0.25, 0.4, 0.8), k(h(20), 0.6, 0.15, 0.3, 0, 0.35), k(h(22), 0, 0.01, 0.08, 0, 0.15)],
			},
			{
				strip: 1,
				keys: [k(h(0), 0, 0.02, 0.1, 0, 0.12), k(h(7, 30), 1, 0.3, 0.05, 0, 0.5), k(h(10), 1, 0.9, 0.35, 0, 1), k(h(17), 1, 0.8, 0.3, 0, 0.9), k(h(19, 30), 1, 0.3, 0.1, 0, 0.5), k(h(21), 0, 0.02, 0.1, 0, 0.12)],
			},
			{
				strip: 2,
				keys: [k(h(0), 0, 0, 0, 0, 0), k(h(9), 0, 0, 0, 0, 0), k(h(11), 0, 0, 0, 1, 0.9), k(h(16), 0, 0, 0, 1, 0.9), k(h(18), 0, 0, 0, 0, 0)],
			},
		],
		effects: [
			{
				from: h(11),
				to: h(16),
				fadeS: 1200,
				strips: [0, 1],
				effect: { type: 'caustics', level: 0.35, hueVar: 0.15, speed: 1, outerPeriodS: 50, innerPeriodS: 3.5, outerDepth: 0.3, innerDepth: 0.5, seed: 11 },
			},
		],
	};
}

function plantedConfig(): DeviceConfig {
	const c = defaultConfig('Office Planted 36"');
	c.strips = [makeStrip(0, 'Front RGBW', 'rgbw', 0, 36, 2), makeStrip(1, 'Back RGB', 'rgb', 4, 36, 1), makeStrip(2, 'Daylight white', 'white', 8, 36, 2)];
	return c;
}

/**
 * In-browser "demo mode": two simulated tanks driven by the shared reference Engine,
 * used when the local server is unreachable. Implements DeviceTransport.
 */
@Injectable({ providedIn: 'root' })
export class DemoSimulator implements DeviceTransport {
	readonly kind = 'demo' as const;
	private tanks = new Map<string, SimTank>();
	private frameTimer: ReturnType<typeof setInterval> | null = null;
	private publishTimer: ReturnType<typeof setInterval> | null = null;
	private lastFrame = 0;
	private lastTick = 0;
	/** Set by DeviceStore: receives every published state. */
	listener: ((id: string, state: DeviceState) => void) | null = null;

	get running(): boolean {
		return this.frameTimer !== null;
	}

	/** Known-device entries for the simulated tanks. */
	devices(): KnownDevice[] {
		return [...this.tanks.values()].map((t) => ({
			id: t.info.id,
			name: t.engine.cfg.name,
			url: 'demo://' + t.info.id,
			source: 'sim',
			online: true,
			lastSeen: Date.now(),
			info: { ...t.info, name: t.engine.cfg.name, radio: this.radioStatus(t) },
		}));
	}

	start(): void {
		if (this.running) return;
		if (this.tanks.size === 0) this.createTanks();
		this.lastFrame = performance.now();
		this.lastTick = 0;
		this.frameTimer = setInterval(() => this.frame(), FRAME_MS);
		this.publishTimer = setInterval(() => this.publishAll(), PUBLISH_MS);
		this.frame();
		this.publishAll();
	}

	stop(): void {
		if (this.frameTimer) clearInterval(this.frameTimer);
		if (this.publishTimer) clearInterval(this.publishTimer);
		this.frameTimer = this.publishTimer = null;
	}

	private createTanks(): void {
		const saved = this.loadSaved();
		const { posix } = browserTz();
		const mk = (id: string, mac: string, cfg: DeviceConfig, sched: Schedule, offset: number, regulated = false) => {
			const s = saved[id];
			const config = s?.config ?? cfg;
			config.radio = { ...DEMO_RADIO, ...(config.radio ?? {}) };
			config.panelLeds = { ...PANEL_LED_DEFAULTS, ...(config.panelLeds ?? {}) };
			config.drive = { ...DRIVE_DEFAULTS, ...(config.drive ?? {}) };
			const engine = new Engine(config, s?.schedule ?? sched, { mode: 'schedule' });
			this.tanks.set(id, {
				info: {
					id,
					name: config.name,
					model: 'aqualight-sim',
					fw: 'demo-1.0.0',
					hw: 'browser',
					protocol: PROTOCOL_VERSION,
					mac,
					ip: '127.0.0.1',
					host: 'aqualight-' + mac.replace(/:/g, '').slice(-6).toLowerCase(),
					channels: 16,
					modules: [{ index: 0, addr: 0x40, present: true, tempC: 34, kind: regulated ? 'regulated' : 'fixed' }],
					ble: false,
					uptimeS: 0,
				},
				engine,
				clockOffsetS: s?.clockOffsetS ?? offset,
				tz: s?.tz ?? posix,
				timeValid: true,
				scenes: s?.scenes ?? [],
				sceneIndex: -1,
				lastChange: 'boot',
				startedMs: Date.now(),
				radio: idleRadio(config.radio.mode),
				regulated,
			});
		};
		mk('demo-reef', 'DE:AD:00:00:00:01', defaultConfig('Living Room Reef 48"'), defaultSchedule(), 0, true);
		mk('demo-planted', 'DE:AD:00:00:00:02', plantedConfig(), plantedSchedule(), 197);
	}

	private tod(t: SimTank): number {
		const d = new Date(Date.now() + t.clockOffsetS * 1000);
		return (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000) % DAY;
	}

	private frame(): void {
		const now = performance.now();
		const dt = Math.min(500, now - this.lastFrame);
		this.lastFrame = now;
		const doTick = now - this.lastTick >= 1000;
		if (doTick) this.lastTick = now;
		for (const t of this.tanks.values()) {
			if (doTick) t.engine.tick(this.tod(t), now);
			t.engine.frame(dt, now / 1000);
		}
	}

	private publishAll(): void {
		if (!this.listener) return;
		for (const [id, t] of this.tanks) this.listener(id, this.snapshot(t));
	}

	/** Rev F readings for module 0 at strip voltage v (no ramp in the demo). */
	private power(t: SimTank, duties: number[][], v: number): DrivePower {
		let iout = 0;
		t.engine.cfg.strips.forEach((s, i) => (duties[i] ?? []).forEach((d, k) => (iout += d * (s.fullCurrentA[k] ?? 0) * driveGain(v, channelVf(s.type, k)))));
		const pout = iout * v;
		const pin = pout / 0.955 + 0.35;
		const r = (x: number, n: number) => Math.round(x * 10 ** n) / 10 ** n;
		return { vin: r(DEMO_VIN - (pin / DEMO_VIN) * 0.02, 2), iin: r(pin / DEMO_VIN, 3), vout: r(v, 2), iout: r(iout, 3), pin: r(pin, 2), pout: r(pout, 2), eff: pin >= 1 ? r(pout / pin, 3) : null, setV: v, actV: v, status: 'ok', fault: null };
	}

	private timeInfo(t: SimTank): TimeInfo {
		return { epoch: Math.floor(Date.now() / 1000 + t.clockOffsetS), tz: t.tz, tod: Math.floor(this.tod(t)), valid: t.timeValid, source: 'api' };
	}

	private snapshot(t: SimTank): DeviceState {
		const e = t.engine;
		const v = t.regulated ? driveTarget(e.cfg.drive ?? DRIVE_DEFAULTS) : null;
		const out = e.outputs(t.info.modules[0].tempC, 16, v === null ? undefined : [v]);
		const modules: ModuleInfo[] = v === null ? t.info.modules : t.info.modules.map((m) => (m.index === 0 ? { ...m, power: this.power(t, out.duties, v) } : m));
		const st = e.state;
		return {
			power: st.power,
			mode: st.mode,
			master: st.master,
			effectsEnabled: st.effectsEnabled,
			effectsLevel: st.effectsLevel,
			static: st.static.map((s) => ({ ...s, c: { ...s.c } })),
			staticEffect: { ...st.staticEffect },
			preview: st.preview ? { tod: st.preview.tod, speed: st.preview.speed, timeoutS: st.preview.timeoutS, simTod: st.preview.simTod } : null,
			time: this.timeInfo(t),
			strips: e.cfg.strips.map((s, i) => ({ id: s.id, current: { ...e.rendered[s.id] }, target: { ...e.targets[s.id] }, duty: out.duties[i] ?? [] })),
			modules,
			powerW: Math.round(out.powerW * 10) / 10,
			limitScale: out.limitScale,
			scheduleName: e.schedule.name,
			sceneIndex: t.sceneIndex,
			lastChange: t.lastChange,
			rssi: -48,
			uptimeS: Math.floor((Date.now() - t.startedMs) / 1000),
		};
	}

	private tank(id: string): SimTank {
		const t = this.tanks.get(id);
		if (!t) throw new Error(`Unknown demo device ${id}`);
		return t;
	}

	private save(): void {
		const out: Saved = {};
		for (const [id, t] of this.tanks) out[id] = { config: t.engine.cfg, schedule: t.engine.schedule, clockOffsetS: t.clockOffsetS, tz: t.tz, scenes: t.scenes };
		try {
			localStorage.setItem(LS_KEY, JSON.stringify(out));
		} catch {
			/* ignore */
		}
	}

	private loadSaved(): Saved {
		try {
			return JSON.parse(localStorage.getItem(LS_KEY) ?? '{}') as Saved;
		} catch {
			return {};
		}
	}

	/** Reset the demo tanks to their factory programs. */
	reset(): void {
		localStorage.removeItem(LS_KEY);
		this.tanks.clear();
		this.createTanks();
	}

	private radioStatus(t: SimTank, now = Date.now()): RadioStatus {
		const cfg = { ...DEMO_RADIO, ...(t.engine.cfg.radio ?? {}) };
		if (t.radio.until && now >= t.radio.until) t.radio = idleRadio(cfg.mode);
		return {
			mode: cfg.mode,
			network: cfg.network,
			wifi: t.radio.wifi,
			ble: cfg.mode === 'ble' || t.radio.wake === 'panel',
			bleClients: 0,
			sleepInS: t.radio.until ? Math.ceil((t.radio.until - now) / 1000) : -1,
			wake: t.radio.wake,
			apClients: 0,
		};
	}

	// ---- DeviceTransport
	async getInfo(id: string): Promise<DeviceInfo> {
		const t = this.tank(id);
		return { ...t.info, name: t.engine.cfg.name, radio: this.radioStatus(t) };
	}
	/** Radio request, simulated like the firmware (docs/PROTOCOL.md "Radio"). The demo tank never really sleeps. */
	async radio(id: string, req: RadioRequest): Promise<RadioResult> {
		const t = this.tank(id);
		const cfg = { ...DEMO_RADIO, ...(t.engine.cfg.radio ?? {}) };
		const until = Date.now() + Math.min(120, Math.max(1, req.min ?? cfg.awakeMin)) * 60_000;
		this.radioStatus(t); // expire an old window first
		if (req.op === 'sleep') t.radio = idleRadio(cfg.mode);
		else if (req.op === 'hotspot') t.radio = { wifi: 'hotspot', until, wake: 'app' };
		else if (t.radio.wifi === 'hotspot') t.radio = { ...t.radio, until };
		else if (cfg.mode !== 'wifi') t.radio = { wifi: 'station', until, wake: 'app' };
		return { ok: true, via: 'wifi', radio: this.radioStatus(t) };
	}
	async getConfig(id: string): Promise<DeviceConfig> {
		return structuredClone(this.tank(id).engine.cfg);
	}
	async putConfig(id: string, cfg: DeviceConfig): Promise<DeviceConfig> {
		const t = this.tank(id);
		const prevMode = t.engine.cfg.radio?.mode;
		// radio / panelLeds / drive are optional on input: absent = keep the stored values
		cfg = {
			...structuredClone(cfg),
			radio: { ...DEMO_RADIO, ...(t.engine.cfg.radio ?? {}), ...(cfg.radio ?? {}) },
			panelLeds: { ...PANEL_LED_DEFAULTS, ...(t.engine.cfg.panelLeds ?? {}), ...(cfg.panelLeds ?? {}) },
			drive: { ...DRIVE_DEFAULTS, ...(t.engine.cfg.drive ?? {}), ...(cfg.drive ?? {}) },
		};
		t.engine.setConfig(cfg);
		if (cfg.radio!.mode !== prevMode && !t.radio.until) t.radio = idleRadio(cfg.radio!.mode);
		t.tz = cfg.tz || t.tz;
		this.save();
		return structuredClone(cfg);
	}
	async getSchedule(id: string): Promise<Schedule> {
		return structuredClone(this.tank(id).engine.schedule);
	}
	async getScenes(id: string): Promise<Scene[]> {
		return structuredClone(this.tank(id).scenes);
	}
	async putScenes(id: string, scenes: Scene[]): Promise<void> {
		this.tank(id).scenes = structuredClone(scenes).slice(0, 8);
		this.tank(id).lastChange = 'app';
		this.save();
	}
	async putSchedule(id: string, s: Schedule): Promise<void> {
		const copy = structuredClone(s);
		for (const tl of copy.timelines) tl.keys.sort((a, b) => a.t - b.t);
		const t = this.tank(id);
		t.engine.setSchedule(copy);
		t.engine.patch({ mode: 'schedule' }, performance.now());
		t.lastChange = 'app';
		this.save();
	}
	async patchState(id: string, p: StatePatch): Promise<DeviceState | null> {
		const t = this.tank(id);
		const { scene, ...rest } = p;
		t.engine.patch(rest, performance.now());
		if (scene !== undefined) {
			const sc = t.scenes[scene];
			if (!sc) throw new Error(`No scene ${scene}`);
			t.engine.patch({ mode: 'static', static: sc.strips, staticEffect: sc.effect }, performance.now());
			t.sceneIndex = scene;
		} else if (p.static !== undefined) t.sceneIndex = -1;
		t.lastChange = 'app';
		t.engine.tick(this.tod(t), performance.now());
		const snap = this.snapshot(t);
		this.listener?.(id, snap);
		return snap;
	}
	async setTime(id: string, ts: TimeSet): Promise<TimeInfo | null> {
		const t = this.tank(id);
		t.clockOffsetS = ts.epoch - Date.now() / 1000;
		if (Math.abs(t.clockOffsetS) < 2) t.clockOffsetS = 0;
		if (ts.tz) t.tz = ts.tz;
		t.timeValid = true;
		this.save();
		return this.timeInfo(t);
	}
	/** Front-panel button, mapped like the firmware (docs/PROTOCOL.md "Front panel vs. app"). */
	async pressButton(id: string, button: PanelButton, long: boolean): Promise<DeviceState | null> {
		const t = this.tank(id);
		const e = t.engine;
		const st = e.state;
		const now = performance.now();
		const step = (d: number) => Math.round(Math.min(1, Math.max(0, st.master + d)) * 100) / 100;
		switch (button) {
			case 'power':
				e.patch(long ? { power: false, mode: 'off' } : { power: !st.power }, now);
				break;
			case 'mode':
				if (long) e.patch({ effectsEnabled: !st.effectsEnabled }, now);
				else {
					// Schedule -> Scene 1 ... Scene N -> Schedule
					const next = st.mode === 'static' && t.sceneIndex >= 0 ? t.sceneIndex + 1 : st.mode === 'schedule' ? 0 : t.scenes.length;
					const sc = t.scenes[next];
					if (sc) {
						e.patch({ power: true, mode: 'static', static: sc.strips, staticEffect: sc.effect }, now);
						t.sceneIndex = next;
					} else {
						e.patch({ power: true, mode: 'schedule' }, now);
						t.sceneIndex = -1;
					}
				}
				break;
			case 'up':
				e.patch({ master: step(long ? 0.02 : 0.1) }, now);
				break;
			case 'down':
				e.patch({ master: step(long ? -0.02 : -0.1) }, now);
				break;
		}
		t.lastChange = 'panel';
		e.tick(this.tod(t), now);
		const snap = this.snapshot(t);
		this.listener?.(id, snap);
		return snap;
	}
	async setWifi(): Promise<void> {
		/* demo: nothing to do */
	}
	async identify(): Promise<void> {
		/* demo: nothing to do */
	}
}
