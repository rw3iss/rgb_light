/**
 * AquaLight lighting engine — REFERENCE IMPLEMENTATION.
 *
 * The firmware (firmware/src/engine/*.cpp) is a line-for-line port of this file,
 * and the local server's simulated devices + the web UI preview run it directly.
 * If you change the math here, change the firmware port and regenerate the shared
 * test vectors (app/shared/test/vectors.json, used by firmware/test/test_vectors).
 *
 * Pipeline per frame (frameHz, default 50 Hz):
 *   tick (tickMs, default 1 s): target[s] = static color | schedule sample at tod | black
 *   slew:   base[s] eases from its value at the last target change to target[s] over transitionMs
 *   effects: base[s] -> rendered[s] (brightness / hue / white-flash modulation, summed effect windows)
 *   output: rendered x master -> strip channels -> gamma -> x maxDuty -> power budget / thermal scale -> duty
 */
import {
	BLACK,
	type Color,
	type DeviceConfig,
	type DriveConfig,
	DRIVE_ABS_MAX_V,
	DRIVE_NOMINAL_V,
	type EffectParams,
	type EffectWindow,
	type Keyframe,
	type Mode,
	type PreviewRequest,
	type Schedule,
	type StatePatch,
	type StaticStrip,
	type StripConfig,
	type StripType,
	EFFECT_NONE,
} from './protocol';

export const DAY = 86400;
export const STATIC_FADE_MS = 800;
export const POWER_FADE_MS = 1500;
export const PREVIEW_FADE_MS = 250;
const TWO_PI = Math.PI * 2;

// ---------------------------------------------------------------- small math
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smoothstep01 = (f: number): number => f * f * (3 - 2 * f);
export function smoothstep(e0: number, e1: number, x: number): number {
	return smoothstep01(clamp01((x - e0) / (e1 - e0)));
}
const frac = (x: number): number => x - Math.floor(x);
/** sin(2*pi*x) with the phase reduced first (keeps float32 ports exact for large times). */
const sinTurns = (x: number): number => Math.sin(TWO_PI * frac(x));

/** 32-bit integer hash (Wang). Identical results in C++ with uint32_t arithmetic. */
export function hash32(x: number): number {
	x = x >>> 0;
	x = (x ^ 61) ^ (x >>> 16);
	x = Math.imul(x, 9) >>> 0;
	x = (x ^ (x >>> 4)) >>> 0;
	x = Math.imul(x, 0x27d4eb2d) >>> 0;
	x = (x ^ (x >>> 15)) >>> 0;
	return x;
}

/** Deterministic random 0..1 from (seed, a, b). */
export function rand01(seed: number, a: number, b = 0): number {
	const h1 = hash32((seed >>> 0) ^ Math.imul((a + 1) >>> 0, 0x9e3779b1));
	const h2 = hash32((h1 ^ Math.imul((b + 1) >>> 0, 0x85ebca77)) >>> 0);
	return h2 / 4294967296;
}

export function color(r = 0, g = 0, b = 0, w = 0, ww = 0): Color {
	return { r, g, b, w, ww };
}

export function lerpColor(a: Color, b: Color, f: number): Color {
	return {
		r: a.r + (b.r - a.r) * f,
		g: a.g + (b.g - a.g) * f,
		b: a.b + (b.b - a.b) * f,
		w: a.w + (b.w - a.w) * f,
		ww: (a.ww ?? 0) + ((b.ww ?? 0) - (a.ww ?? 0)) * f,
	};
}

export function scaleColor(c: Color, k: number): Color {
	return { r: c.r * k, g: c.g * k, b: c.b * k, w: c.w * k, ww: (c.ww ?? 0) * k };
}

export function colorEq(a: Color, b: Color, eps = 1e-6): boolean {
	return (
		Math.abs(a.r - b.r) < eps &&
		Math.abs(a.g - b.g) < eps &&
		Math.abs(a.b - b.b) < eps &&
		Math.abs(a.w - b.w) < eps &&
		Math.abs((a.ww ?? 0) - (b.ww ?? 0)) < eps
	);
}

// ---------------------------------------------------------------- schedule sampling
/** Color x intensity at a time of day. Keys must be sorted by t. Wraps midnight. */
export function sampleTimeline(keys: Keyframe[], tod: number): Color {
	if (keys.length === 0) return { ...BLACK };
	if (keys.length === 1) return scaleColor(keys[0].c, keys[0].i);
	tod = ((tod % DAY) + DAY) % DAY;
	let i0 = keys.length - 1; // before the first key -> last key of the previous day
	for (let k = 0; k < keys.length; k++) {
		if (keys[k].t <= tod) i0 = k;
		else break;
	}
	const k0 = keys[i0];
	const k1 = keys[(i0 + 1) % keys.length];
	let span = (k1.t - k0.t + DAY) % DAY;
	if (span === 0) span = DAY;
	let f = ((tod - k0.t + DAY) % DAY) / span;
	const ease = k0.ease ?? 'smooth';
	if (ease === 'step') f = 0;
	else if (ease === 'smooth') f = smoothstep01(f);
	const c = lerpColor(k0.c, k1.c, f);
	const i = k0.i + (k1.i - k0.i) * f;
	return scaleColor(c, i);
}

/** 0..1 weight of an effect window at a time of day (with edge fades). */
export function windowWeight(win: EffectWindow, tod: number): number {
	if (win.from === win.to) return 1;
	const len = (win.to - win.from + DAY) % DAY;
	const pos = (((tod - win.from) % DAY) + DAY) % DAY;
	if (pos >= len) return 0;
	const fade = Math.min(win.fadeS, len / 2);
	if (fade <= 0) return 1;
	return Math.min(1, pos / fade, (len - pos) / fade);
}

// ---------------------------------------------------------------- effects
export interface EffectMod {
	/** Brightness multiplier (>= 0). */
	bright: number;
	/** Hue rotation in turns (1 = 360 deg) around the gray axis, RGB only. */
	hue: number;
	/** Mix toward full white (lightning), 0..1. */
	white: number;
}

export const MOD_IDENTITY: EffectMod = { bright: 1, hue: 0, white: 0 };

/**
 * Evaluate one effect for one strip.
 * @param e     effect parameters
 * @param tSec  effect clock, seconds (monotonic; any origin)
 * @param strip strip id (per-strip phase)
 * @param L     effective level = e.level x window weight x global effectsLevel (0..1)
 */
export function effectMod(e: EffectParams, tSec: number, strip: number, L: number): EffectMod {
	if (e.type === 'none' || L <= 0) return { ...MOD_IDENTITY };
	const phi = rand01(e.seed, strip);
	const tau = tSec * e.speed;
	const outer = Math.max(0.5, e.outerPeriodS);
	const inner = Math.max(0.05, e.innerPeriodS);
	const O = 0.5 + 0.5 * sinTurns(tau / outer + phi);
	const I =
		(sinTurns(tau / inner + 3.1 * phi) +
			0.5 * sinTurns(tau / (inner * 0.618) + 5.7 * phi) +
			0.25 * sinTurns(tau / (inner * 0.382) + 7.3 * phi)) /
		1.75;
	const od = e.outerDepth;
	const id = e.innerDepth;
	switch (e.type) {
		case 'shimmer':
			return {
				bright: 1 - L * (0.6 * od * (1 - O) + 0.4 * id * (0.5 + 0.5 * I)),
				hue: L * e.hueVar * 0.08 * I,
				white: 0,
			};
		case 'caustics':
			return {
				bright: 1 + L * (0.35 * id * I * (0.6 + 0.4 * O) - 0.15 * od * (1 - O)),
				hue: L * e.hueVar * 0.05 * sinTurns(tau / (inner * 2.3) + phi),
				white: 0,
			};
		case 'clouds': {
			const cover = smoothstep(0.45, 0.95, 0.65 * O + 0.35 * (0.5 + 0.5 * sinTurns(tau / (outer * 0.37) + 2.3 * phi)));
			return {
				bright: 1 - L * (0.7 * od * cover + 0.1 * id * (0.5 + 0.5 * I)),
				hue: L * e.hueVar * 0.03 * cover,
				white: 0,
			};
		}
		case 'storm': {
			const base = 1 - L * 0.6 * od * (0.5 + 0.5 * O);
			// lightning: one chance per inner period, same instant on every strip
			const slot = Math.floor(tau / inner);
			let flash = 0;
			if (rand01(e.seed, 1000, slot) < 0.15 * L) {
				const start = rand01(e.seed, 2000, slot) * inner * 0.8;
				const local = tau - slot * inner - start;
				if (local >= 0 && local < 0.25) {
					const k = 1 - local / 0.25;
					flash = k * k;
				}
			}
			return { bright: base, hue: L * e.hueVar * 0.04 * I, white: id * flash * Math.min(1, L * 2) };
		}
		case 'breathe':
			return { bright: 1 - L * 0.8 * od * (1 - O), hue: 0, white: 0 };
		case 'hueDrift':
			return {
				bright: 1 - L * 0.1 * id * (0.5 + 0.5 * I),
				hue: L * e.hueVar * 0.5 * (O - 0.5) + L * id * 0.03 * I,
				white: 0,
			};
		case 'twinkle': {
			const slotLen = Math.max(0.05, inner / 4);
			const slot = Math.floor(tau / slotLen);
			const r = rand01(e.seed, strip, slot);
			const spark = r > 1 - 0.35 * L ? 1 - frac(tau / slotLen) : 0;
			return {
				bright: 1 - L * 0.25 * od * (1 - O) + id * 0.6 * spark,
				hue: e.hueVar * 0.1 * (rand01(e.seed, strip + 100, slot) - 0.5) * 2 * spark,
				white: 0,
			};
		}
		default:
			return { ...MOD_IDENTITY };
	}
}

/** Combine two modulations (applied in sequence). */
export function combineMods(a: EffectMod, b: EffectMod): EffectMod {
	return { bright: a.bright * b.bright, hue: a.hue + b.hue, white: 1 - (1 - a.white) * (1 - b.white) };
}

/** Apply a modulation to a color: hue-rotate RGB, scale all channels, mix toward white, clamp. */
export function applyMod(c: Color, m: EffectMod): Color {
	let { r, g, b } = c;
	if (m.hue !== 0) {
		const th = TWO_PI * frac(m.hue);
		const cosA = Math.cos(th);
		const sinA = Math.sin(th);
		const k = (1 - cosA) / 3;
		const s = Math.sqrt(1 / 3) * sinA;
		const d = cosA + k;
		const nr = r * d + g * (k - s) + b * (k + s);
		const ng = r * (k + s) + g * d + b * (k - s);
		const nb = r * (k - s) + g * (k + s) + b * d;
		r = nr;
		g = ng;
		b = nb;
	}
	const br = Math.max(0, m.bright);
	const wx = clamp01(m.white);
	const f = (x: number) => clamp01(clamp01(x * br) + wx);
	return { r: f(r), g: f(g), b: f(b), w: f(c.w), ww: clamp01((c.ww ?? 0) * br) };
}

/** Modulation for a strip from all schedule effect windows active at tod. */
export function scheduleMod(
	windows: EffectWindow[],
	tod: number,
	tSec: number,
	strip: number,
	globalLevel: number,
): EffectMod {
	let m: EffectMod = { ...MOD_IDENTITY };
	for (const w of windows) {
		if (w.strips.length > 0 && !w.strips.includes(strip)) continue;
		const wt = windowWeight(w, tod);
		if (wt <= 0) continue;
		m = combineMods(m, effectMod(w.effect, tSec, strip, clamp01(w.effect.level * wt * globalLevel)));
	}
	return m;
}

// ---------------------------------------------------------------- strip channel mapping
const luma = (c: Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;

/** Map a color to a strip's physical channels (order = STRIP_CHANNELS[type]). */
export function toChannels(type: StripType, c: Color): number[] {
	const ww = c.ww ?? 0;
	switch (type) {
		case 'white':
			return [clamp01(c.w + ww + luma(c))];
		case 'rgb':
			return [clamp01(c.r + c.w + ww), clamp01(c.g + c.w + 0.75 * ww), clamp01(c.b + c.w + 0.45 * ww)];
		case 'rgbw':
			return [clamp01(c.r), clamp01(c.g), clamp01(c.b), clamp01(c.w + ww)];
		case 'rgbww':
			return [clamp01(c.r), clamp01(c.g), clamp01(c.b), clamp01(c.w), clamp01(ww)];
	}
}

export interface OutputResult {
	/** Duty 0..1 per strip channel (same order as StripConfig.channels). */
	duties: number[][];
	/** 12-bit PWM value per global channel (index = global channel). */
	pwm: number[];
	powerW: number;
	limitScale: number;
}

// ---------------------------------------------------------------- drive voltage model (driver rev F)
/** Strip voltage the rated currents (fullCurrentA) refer to. */
export const NOMINAL_STRIP_V = 12;
/** Forward drop of one LED group (3 LEDs + resistor knee): red groups ~6 V, W / G / B groups ~9 V. */
export const VF_RED = 6;
export const VF_WGB = 9;

/** Forward-drop model voltage of channel k of a strip type (red = k 0 of the color types). */
export function channelVf(type: StripType, k: number): number {
	return type !== 'white' && k === 0 ? VF_RED : VF_WGB;
}

/**
 * Group current gain at strip voltage v relative to 12 V: (v - vf) / (12 - vf), >= 0.
 * The current of a resistor-limited LED group rises linearly with the voltage above its forward drop.
 */
export function driveGain(v: number, vf: number): number {
	const g = (v - vf) / (NOMINAL_STRIP_V - vf);
	return g > 0 ? g : 0;
}

/**
 * Color balance factor for a non-red channel: gain_R / gain_c, capped at 1 (only scales down).
 * Keeps the W/G/B output in the 12 V ratio to red when the strip voltage rises.
 */
export function colorCompFactor(vRed: number, vChan: number): number {
	const gc = driveGain(vChan, VF_WGB);
	if (gc <= 0) return 1;
	const f = driveGain(vRed, VF_RED) / gc;
	return f < 1 ? f : 1;
}

/** Strip voltage a drive config asks for: auto = 12.0 V; manual = setV clamped to 12.0..min(maxV, 13.5). */
export function driveTarget(cfg: DriveConfig): number {
	if (cfg.mode === 'auto') return DRIVE_NOMINAL_V;
	const hi = Math.min(Math.max(cfg.maxV, DRIVE_NOMINAL_V), DRIVE_ABS_MAX_V);
	return Math.min(Math.max(cfg.setV, DRIVE_NOMINAL_V), hi);
}

/**
 * Rendered colors -> PWM duties with gamma, per-strip duty cap, global power budget and
 * thermal derating. `maxTempC` = hottest driver board (null = unknown / no sensor).
 *
 * `moduleV` (driver rev F): measured strip-rail voltage per module (index = floor(channel / 16)).
 * Absent / null entry = fixed supply (rev E): watts = duty x fullCurrentA x supplyV, as before.
 * Known: channel current = fullCurrentA x driveGain(v, vf); watts use v; and with
 * cfg.drive.colorComp (default on) the W/G/B channels of strips with a red channel scale by
 * colorCompFactor(v_red, v_chan) so the mix stays as at 12 V.
 */
export function computeOutputs(
	cfg: DeviceConfig,
	rendered: Color[],
	master: number,
	maxTempC: number | null,
	channelCount: number,
	moduleV?: (number | null)[],
): OutputResult {
	const duties: number[][] = [];
	let watts = 0;
	const comp = cfg.drive?.colorComp !== false;
	const chanV = (ch: number | undefined): number | null => {
		if (!moduleV || ch === undefined || ch < 0) return null;
		const v = moduleV[Math.floor(ch / 16)];
		return v === undefined || v === null ? null : v;
	};
	for (const s of cfg.strips) {
		const c = rendered[s.id] ?? BLACK;
		const chs = s.enabled ? toChannels(s.type, scaleColor(c, clamp01(master))) : [];
		const d = chs.map((v) => Math.pow(v, cfg.gamma) * clamp01(s.maxDuty));
		const vRed = s.type !== 'white' ? chanV(s.channels[0]) : null;
		d.forEach((v, k) => {
			const vk = chanV(s.channels[k]);
			const amps = s.fullCurrentA[k] ?? 0;
			if (vk === null) {
				watts += v * amps * cfg.supplyV;
				return;
			}
			if (comp && k > 0 && vRed !== null) d[k] = v = v * colorCompFactor(vRed, vk);
			watts += v * amps * driveGain(vk, channelVf(s.type, k)) * vk;
		});
		duties.push(d);
	}
	let scale = cfg.powerBudgetW > 0 && watts > cfg.powerBudgetW ? cfg.powerBudgetW / watts : 1;
	if (maxTempC !== null) scale = Math.min(scale, clamp01(1 - (maxTempC - cfg.thermalDerateC) / 15));
	const pwm = new Array<number>(channelCount).fill(0);
	cfg.strips.forEach((s, i) => {
		duties[i] = duties[i].map((v) => v * scale);
		duties[i].forEach((v, k) => {
			const ch = s.channels[k];
			if (ch !== undefined && ch >= 0 && ch < channelCount) pwm[ch] = Math.round(v * 4095);
		});
	});
	return { duties, pwm, powerW: watts * scale, limitScale: scale };
}

// ---------------------------------------------------------------- engine
interface Slew {
	from: Color;
	to: Color;
	elapsedMs: number;
	durMs: number;
}

export interface EngineState {
	power: boolean;
	mode: Mode;
	master: number;
	effectsEnabled: boolean;
	effectsLevel: number;
	static: StaticStrip[];
	staticEffect: EffectParams;
	preview: (PreviewRequest & { simTod: number; startedMs: number; prevMode: Mode }) | null;
}

export function defaultEngineState(): EngineState {
	return {
		power: true,
		mode: 'schedule',
		master: 1,
		effectsEnabled: true,
		effectsLevel: 1,
		static: [],
		staticEffect: { ...EFFECT_NONE },
		preview: null,
	};
}

/**
 * Stateful engine. Drive it with tick() every cfg.tickMs and frame() every 1/frameHz.
 * Times are passed in so the engine is deterministic and testable.
 */
export class Engine {
	state: EngineState;
	base: Color[] = [];
	rendered: Color[] = [];
	targets: Color[] = [];
	private slews: (Slew | null)[] = [];
	private lastTod = 0;
	private nowMs = 0;
	private fadeOverrideMs: number | null = null;

	constructor(
		public cfg: DeviceConfig,
		public schedule: Schedule,
		state?: Partial<EngineState>,
	) {
		this.state = { ...defaultEngineState(), ...state };
		for (let i = 0; i < 16; i++) {
			this.base.push({ ...BLACK });
			this.rendered.push({ ...BLACK });
			this.targets.push({ ...BLACK });
			this.slews.push(null);
		}
	}

	setSchedule(s: Schedule): void {
		this.schedule = s;
	}

	setConfig(c: DeviceConfig): void {
		this.cfg = c;
	}

	/** Apply a state patch (from HTTP / WS / BLE / buttons). */
	patch(p: StatePatch, nowMs = this.nowMs): void {
		const st = this.state;
		if (p.power !== undefined && p.power !== st.power) {
			st.power = p.power;
			this.fadeOverrideMs = POWER_FADE_MS;
		}
		if (p.master !== undefined) st.master = clamp01(p.master);
		if (p.effectsEnabled !== undefined) st.effectsEnabled = p.effectsEnabled;
		if (p.effectsLevel !== undefined) st.effectsLevel = clamp01(p.effectsLevel);
		if (p.staticEffect !== undefined) st.staticEffect = p.staticEffect;
		if (p.static !== undefined) {
			for (const s of p.static) {
				const k = st.static.findIndex((x) => x.strip === s.strip);
				if (k >= 0) st.static[k] = s;
				else st.static.push(s);
			}
			if (p.mode === undefined && st.mode !== 'off') {
				st.mode = 'static';
				st.preview = null;
			}
			this.fadeOverrideMs = STATIC_FADE_MS;
		}
		if (p.mode !== undefined && p.mode !== 'preview') {
			st.mode = p.mode;
			st.preview = null;
			this.fadeOverrideMs = STATIC_FADE_MS;
		}
		if (p.preview !== undefined) {
			if (p.preview === null) {
				if (st.preview) st.mode = st.preview.prevMode;
				st.preview = null;
			} else {
				const prevMode = st.preview ? st.preview.prevMode : st.mode;
				st.preview = { ...p.preview, simTod: p.preview.tod, startedMs: nowMs, prevMode };
				st.mode = 'preview';
			}
			this.fadeOverrideMs = PREVIEW_FADE_MS;
		}
	}

	/** Time of day the schedule is evaluated at (simulated in preview mode). */
	activeTod(tod: number): number {
		return this.state.mode === 'preview' && this.state.preview ? this.state.preview.simTod : tod;
	}

	/** Schedule tick: compute new targets. `tod` = local seconds after midnight. */
	tick(tod: number, nowMs: number): void {
		this.lastTod = tod;
		this.nowMs = nowMs;
		const st = this.state;
		if (st.preview) {
			const timeout = (st.preview.timeoutS || 600) * 1000;
			if (nowMs - st.preview.startedMs > timeout) this.patch({ preview: null }, nowMs);
		}
		const sched = this.schedule;
		let dur = st.mode === 'schedule' ? sched.transitionMs : st.mode === 'preview' ? PREVIEW_FADE_MS : STATIC_FADE_MS;
		if (this.fadeOverrideMs !== null) {
			dur = this.fadeOverrideMs;
			this.fadeOverrideMs = null;
		}
		for (let s = 0; s < 16; s++) {
			let t: Color;
			if (!st.power || st.mode === 'off') t = { ...BLACK };
			else if (st.mode === 'static') {
				const ss = st.static.find((x) => x.strip === s);
				t = ss ? scaleColor(ss.c, ss.i) : { ...BLACK };
			} else {
				const tl = sched.timelines.find((x) => x.strip === s);
				t = tl ? sampleTimeline(tl.keys, this.activeTod(tod)) : { ...BLACK };
			}
			this.targets[s] = t;
			const sl = this.slews[s];
			const currentTo = sl ? sl.to : this.base[s];
			if (!colorEq(currentTo, t)) this.slews[s] = { from: { ...this.base[s] }, to: t, elapsedMs: 0, durMs: Math.max(1, dur) };
		}
	}

	/** Render one frame. `dtMs` since the previous frame, `tSec` = effect clock. */
	frame(dtMs: number, tSec: number): Color[] {
		const st = this.state;
		if (st.preview) st.preview.simTod = (st.preview.simTod + (dtMs / 1000) * st.preview.speed) % DAY;
		for (let s = 0; s < 16; s++) {
			const sl = this.slews[s];
			if (sl) {
				sl.elapsedMs += dtMs;
				const f = Math.min(1, sl.elapsedMs / sl.durMs);
				this.base[s] = lerpColor(sl.from, sl.to, smoothstep01(f));
				if (f >= 1) this.slews[s] = null;
			}
			let m: EffectMod = { ...MOD_IDENTITY };
			if (st.power && st.effectsEnabled && st.mode !== 'off') {
				if (st.mode === 'static') {
					m = effectMod(st.staticEffect, tSec, s, clamp01(st.staticEffect.level * st.effectsLevel));
				} else {
					m = scheduleMod(this.schedule.effects, this.activeTod(this.lastTod), tSec, s, st.effectsLevel);
				}
			}
			this.rendered[s] = applyMod(this.base[s], m);
		}
		return this.rendered;
	}

	outputs(maxTempC: number | null, channelCount: number, moduleV?: (number | null)[]): OutputResult {
		return computeOutputs(this.cfg, this.rendered, this.state.master, maxTempC, channelCount, moduleV);
	}
}

/**
 * Stateless preview: the color a strip shows at `tod` with effects at clock `tSec`
 * (no slew). Used by the UI timeline thumbnails and the 3D tank.
 */
export function previewAt(
	schedule: Schedule,
	strip: number,
	tod: number,
	tSec: number,
	effectsLevel = 1,
): Color {
	const tl = schedule.timelines.find((x) => x.strip === strip);
	const base = tl ? sampleTimeline(tl.keys, tod) : { ...BLACK };
	return applyMod(base, scheduleMod(schedule.effects, tod, tSec, strip, effectsLevel));
}

// ---------------------------------------------------------------- defaults & load estimate
/**
 * Current per channel at 100 % duty for a 12 V strip. 12 V strips run LEDs in groups of 3
 * in series, ~20 mA per group per color die.
 */
export function estimateChannelCurrentA(lengthIn: number, ledsPerIn: number, mAPerGroup = 20): number {
	const leds = Math.round(lengthIn * ledsPerIn);
	return (Math.ceil(leds / 3) * mAPerGroup) / 1000;
}

export function makeStrip(
	id: number,
	name: string,
	type: StripType,
	firstChannel: number,
	lengthIn = 48,
	ledsPerIn = 1,
): StripConfig {
	const n = type === 'white' ? 1 : type === 'rgb' ? 3 : type === 'rgbw' ? 4 : 5;
	const channels = type === 'white' ? [firstChannel + 3] : Array.from({ length: n }, (_, k) => firstChannel + k);
	const a = estimateChannelCurrentA(lengthIn, ledsPerIn);
	return { id, name, type, enabled: true, channels, lengthIn, ledsPerIn, fullCurrentA: channels.map(() => a), maxDuty: 1, position: id };
}

/**
 * Default panel: one driver module, connectors A..D = white, RGB, RGBW, RGBW (48 in).
 * Mounted front -> back in the same order: white "showroom" strip at the viewing side, then the
 * color strips together (RGB, RGBW front, RGBW back) so color fades blend front to back.
 */
export function defaultConfig(name = 'AquaLight'): DeviceConfig {
	return {
		name,
		strips: [
			makeStrip(0, 'White', 'white', 0, 48, 1),
			makeStrip(1, 'RGB', 'rgb', 4, 48, 1),
			makeStrip(2, 'RGBW front', 'rgbw', 8, 48, 2),
			makeStrip(3, 'RGBW back', 'rgbw', 12, 48, 2),
		],
		tickMs: 1000,
		frameHz: 50,
		gamma: 2.2,
		pwmHz: 1500,
		i2cHz: 400000,
		supplyV: 12,
		powerBudgetW: 0,
		thermalDerateC: 70,
		tz: 'UTC0',
		ntpServer: 'pool.ntp.org',
	};
}

const h = (hh: number, mm = 0) => hh * 3600 + mm * 60;

/** Built-in day cycle: night moonlight -> sunrise -> reef day -> sunset -> moonlight. */
export function defaultSchedule(): Schedule {
	const k = (t: number, r: number, g: number, b: number, w: number, i: number): Keyframe => ({
		t,
		c: { r, g, b, w, ww: 0 },
		i,
		ease: 'smooth',
	});
	const night = (t: number) => k(t, 0.0, 0.02, 0.12, 0, 0.25);
	const rgbKeys = [
		night(h(0)),
		k(h(6, 30), 0.0, 0.0, 0.1, 0, 0.3),
		k(h(7, 15), 1.0, 0.35, 0.05, 0, 0.6),
		k(h(8, 30), 1.0, 0.75, 0.45, 0, 0.9),
		k(h(12), 0.75, 0.85, 1.0, 0, 1.0),
		k(h(17, 30), 1.0, 0.7, 0.4, 0, 0.9),
		k(h(19), 1.0, 0.25, 0.08, 0, 0.6),
		k(h(20), 0.2, 0.05, 0.4, 0, 0.35),
		night(h(21)),
	];
	const rgbwKeys = (blueBias: number) => [
		k(h(0), 0, 0.02, 0.15 * blueBias, 0, 0.2),
		k(h(7), 0.6, 0.2, 0.3, 0, 0.3),
		k(h(9), 0.4, 0.5, 0.9, 0.5, 0.8),
		k(h(12), 0.3, 0.5, 1.0, 1.0, 1.0),
		k(h(16), 0.3, 0.5, 1.0, 0.9, 0.95),
		k(h(19), 0.8, 0.3, 0.6, 0.2, 0.5),
		k(h(21), 0, 0.02, 0.15 * blueBias, 0, 0.2),
	];
	const whiteKeys = [
		k(h(0), 0, 0, 0, 0, 0),
		k(h(8), 0, 0, 0, 0, 0),
		k(h(10), 0, 0, 0, 1, 0.8),
		k(h(15), 0, 0, 0, 1, 0.8),
		k(h(17), 0, 0, 0, 0, 0),
	];
	return {
		version: 1,
		name: 'Reef day',
		transitionMs: 2000,
		timelines: [
			{ strip: 0, keys: whiteKeys },
			{ strip: 1, keys: rgbKeys },
			{ strip: 2, keys: rgbwKeys(1) },
			{ strip: 3, keys: rgbwKeys(1.4) },
		],
		effects: [
			{
				from: h(10),
				to: h(16),
				fadeS: 1800,
				strips: [],
				effect: { type: 'caustics', level: 0.5, hueVar: 0.2, speed: 1, outerPeriodS: 45, innerPeriodS: 3, outerDepth: 0.4, innerDepth: 0.6, seed: 7 },
			},
			{
				from: h(21),
				to: h(6),
				fadeS: 900,
				strips: [],
				effect: { type: 'shimmer', level: 0.4, hueVar: 0.1, speed: 1, outerPeriodS: 90, innerPeriodS: 6, outerDepth: 0.5, innerDepth: 0.4, seed: 3 },
			},
		],
	};
}
