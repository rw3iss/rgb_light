/**
 * Request validation for the simulated device API (mirrors the firmware's limits in PROTOCOL.md).
 * Each validator throws ValidationError with a readable message, or returns the cleaned value.
 */
import {
	MAX_EFFECT_WINDOWS,
	MAX_KEYS_PER_STRIP,
	MAX_MODULES,
	MAX_SCENES,
	CHANNELS_PER_MODULE,
	MAX_STRIPS,
	STRIP_CHANNELS,
	RADIO_DEFAULTS,
	PANEL_LED_DEFAULTS,
	DRIVE_ABS_MAX_V,
	DRIVE_DEFAULTS,
	DRIVE_NOMINAL_V,
	type DriveConfig,
	type PanelLedConfig,
	type Color,
	type DeviceConfig,
	type RadioConfig,
	type RadioRequest,
	type EffectParams,
	type EffectType,
	type Scene,
	type Schedule,
	type StaticStrip,
	type StatePatch,
	type StripType,
	type TimeSet,
	type WifiSet,
} from '@aqualight/shared';

export class ValidationError extends Error {}

const fail = (msg: string): never => {
	throw new ValidationError(msg);
};
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function num(v: unknown, path: string, min = -Infinity, max = Infinity): number {
	if (typeof v !== 'number' || !Number.isFinite(v)) fail(`${path}: expected a number`);
	if ((v as number) < min || (v as number) > max) fail(`${path}: out of range ${min}..${max}`);
	return v as number;
}
/** Numbers that clamp (firmware rule): must be a finite number, then rounded and clamped to min..max. */
const clampInt = (v: unknown, path: string, min: number, max: number): number => Math.min(max, Math.max(min, Math.round(num(v, path))));
const int = (v: unknown, path: string, min: number, max: number): number => {
	const n = num(v, path, min, max);
	if (!Number.isInteger(n)) fail(`${path}: expected an integer`);
	return n;
};
const bool = (v: unknown, path: string): boolean => (typeof v === 'boolean' ? v : fail(`${path}: expected a boolean`));
const str = (v: unknown, path: string, maxLen = 64): string => {
	if (typeof v !== 'string') fail(`${path}: expected a string`);
	if ((v as string).length > maxLen) fail(`${path}: longer than ${maxLen}`);
	return v as string;
};
const arr = (v: unknown, path: string, maxLen: number): unknown[] => {
	if (!Array.isArray(v)) fail(`${path}: expected an array`);
	if ((v as unknown[]).length > maxLen) fail(`${path}: more than ${maxLen} items`);
	return v as unknown[];
};
const obj = (v: unknown, path: string): Record<string, unknown> => (isObj(v) ? v : fail(`${path}: expected an object`));

const STRIP_TYPES = Object.keys(STRIP_CHANNELS) as StripType[];
const EFFECT_TYPES: EffectType[] = ['none', 'shimmer', 'caustics', 'clouds', 'storm', 'breathe', 'hueDrift', 'twinkle'];
const MAX_CHANNEL = MAX_MODULES * CHANNELS_PER_MODULE - 1;

export function validateColor(v: unknown, path: string): Color {
	const o = obj(v, path);
	const c: Color = {
		r: num(o.r, `${path}.r`, 0, 1),
		g: num(o.g, `${path}.g`, 0, 1),
		b: num(o.b, `${path}.b`, 0, 1),
		w: num(o.w, `${path}.w`, 0, 1),
	};
	if (o.ww !== undefined) c.ww = num(o.ww, `${path}.ww`, 0, 1);
	return c;
}

export function validateEffect(v: unknown, path: string): EffectParams {
	const o = obj(v, path);
	if (!EFFECT_TYPES.includes(o.type as EffectType)) fail(`${path}.type: unknown effect ${String(o.type)}`);
	return {
		type: o.type as EffectType,
		level: num(o.level, `${path}.level`, 0, 1),
		hueVar: num(o.hueVar, `${path}.hueVar`, 0, 1),
		speed: num(o.speed, `${path}.speed`, 0.1, 10),
		outerPeriodS: num(o.outerPeriodS, `${path}.outerPeriodS`, 0, 86400),
		innerPeriodS: num(o.innerPeriodS, `${path}.innerPeriodS`, 0, 86400),
		outerDepth: num(o.outerDepth, `${path}.outerDepth`, 0, 1),
		innerDepth: num(o.innerDepth, `${path}.innerDepth`, 0, 1),
		seed: int(o.seed, `${path}.seed`, 0, 0xffffffff),
	};
}

export function validateSchedule(v: unknown): Schedule {
	const o = obj(v, 'schedule');
	if (o.version !== 1) fail('schedule.version: must be 1');
	const seen = new Set<number>();
	const timelines = arr(o.timelines, 'timelines', MAX_STRIPS).map((t, i) => {
		const p = `timelines[${i}]`;
		const tl = obj(t, p);
		const strip = int(tl.strip, `${p}.strip`, 0, MAX_STRIPS - 1);
		if (seen.has(strip)) fail(`${p}.strip: duplicate strip ${strip}`);
		seen.add(strip);
		const keys = arr(tl.keys, `${p}.keys`, MAX_KEYS_PER_STRIP).map((k, j) => {
			const kp = `${p}.keys[${j}]`;
			const ko = obj(k, kp);
			const key = { t: int(ko.t, `${kp}.t`, 0, 86399), c: validateColor(ko.c, `${kp}.c`), i: num(ko.i, `${kp}.i`, 0, 1) } as Schedule['timelines'][number]['keys'][number];
			if (ko.ease !== undefined) {
				if (!['linear', 'smooth', 'step'].includes(ko.ease as string)) fail(`${kp}.ease: must be linear, smooth or step`);
				key.ease = ko.ease as 'linear' | 'smooth' | 'step';
			}
			return key;
		});
		if (keys.length === 0) fail(`${p}.keys: at least one key is required`);
		keys.sort((a, b) => a.t - b.t);
		return { strip, keys };
	});
	const effects = arr(o.effects ?? [], 'effects', MAX_EFFECT_WINDOWS).map((w, i) => {
		const p = `effects[${i}]`;
		const wo = obj(w, p);
		return {
			from: int(wo.from, `${p}.from`, 0, 86399),
			to: int(wo.to, `${p}.to`, 0, 86399),
			fadeS: num(wo.fadeS, `${p}.fadeS`, 0, 86400),
			strips: arr(wo.strips ?? [], `${p}.strips`, MAX_STRIPS).map((s, j) => int(s, `${p}.strips[${j}]`, 0, MAX_STRIPS - 1)),
			effect: validateEffect(wo.effect, `${p}.effect`),
		};
	});
	return {
		version: 1,
		name: str(o.name ?? '', 'name'),
		transitionMs: num(o.transitionMs ?? 2000, 'transitionMs', 0, 600000),
		timelines,
		effects,
	};
}

/**
 * `radio` absent = keep `prevRadio` (or leave unset); given = merged over `prevRadio` / defaults, then validated.
 * `panelLeds` works the same way with `prevPanelLeds`, `drive` with `prevDrive`.
 */
export function validateConfig(v: unknown, prevRadio?: RadioConfig, prevPanelLeds?: PanelLedConfig, prevDrive?: DriveConfig): DeviceConfig {
	const o = obj(v, 'config');
	const ids = new Set<number>();
	const strips = arr(o.strips, 'strips', MAX_STRIPS).map((s, i) => {
		const p = `strips[${i}]`;
		const so = obj(s, p);
		const id = int(so.id, `${p}.id`, 0, MAX_STRIPS - 1);
		if (ids.has(id)) fail(`${p}.id: duplicate strip id ${id}`);
		ids.add(id);
		if (!STRIP_TYPES.includes(so.type as StripType)) fail(`${p}.type: must be one of ${STRIP_TYPES.join(', ')}`);
		const type = so.type as StripType;
		const n = STRIP_CHANNELS[type].length;
		const channels = arr(so.channels, `${p}.channels`, 5).map((c, j) => int(c, `${p}.channels[${j}]`, 0, MAX_CHANNEL));
		if (channels.length !== n) fail(`${p}.channels: ${type} needs ${n} channels`);
		const fullCurrentA = arr(so.fullCurrentA, `${p}.fullCurrentA`, 5).map((c, j) => num(c, `${p}.fullCurrentA[${j}]`, 0, 20));
		if (fullCurrentA.length !== n) fail(`${p}.fullCurrentA: ${type} needs ${n} values`);
		return {
			id,
			name: str(so.name, `${p}.name`),
			type,
			enabled: bool(so.enabled, `${p}.enabled`),
			channels,
			lengthIn: num(so.lengthIn, `${p}.lengthIn`, 0, 1000),
			ledsPerIn: num(so.ledsPerIn, `${p}.ledsPerIn`, 0, 20),
			fullCurrentA,
			maxDuty: num(so.maxDuty, `${p}.maxDuty`, 0, 1),
			position: so.position === undefined || so.position === null ? undefined : int(so.position, `${p}.position`, 0, MAX_STRIPS - 1),
		};
	});
	normalizePositions(strips);
	return {
		name: str(o.name, 'name', 32),
		strips,
		tickMs: int(o.tickMs, 'tickMs', 50, 60000),
		frameHz: int(o.frameHz, 'frameHz', 1, 200),
		gamma: num(o.gamma, 'gamma', 1, 4),
		pwmHz: int(o.pwmHz, 'pwmHz', 24, 1526),
		i2cHz: int(o.i2cHz, 'i2cHz', 10000, 1000000),
		supplyV: num(o.supplyV, 'supplyV', 1, 60),
		powerBudgetW: num(o.powerBudgetW, 'powerBudgetW', 0, 10000),
		thermalDerateC: num(o.thermalDerateC, 'thermalDerateC', 0, 150),
		tz: str(o.tz, 'tz', 64),
		ntpServer: str(o.ntpServer, 'ntpServer', 64),
		...(o.radio !== undefined ? { radio: validateRadio(o.radio, prevRadio) } : prevRadio ? { radio: prevRadio } : {}),
		...(o.panelLeds !== undefined ? { panelLeds: validatePanelLeds(o.panelLeds, prevPanelLeds) } : prevPanelLeds ? { panelLeds: prevPanelLeds } : {}),
		...(o.drive !== undefined ? { drive: validateDrive(o.drive, prevDrive) } : prevDrive ? { drive: prevDrive } : {}),
	};
}

function oneOf<T extends string>(v: unknown, path: string, values: readonly T[]): T {
	if (!values.includes(v as T)) fail(`${path}: must be one of ${values.join(', ')}`);
	return v as T;
}

/** RadioConfig (PROTOCOL.md "Radio"). Missing fields come from `base`. */
export function validateRadio(v: unknown, base: RadioConfig = RADIO_DEFAULTS): RadioConfig {
	const o = { ...base, ...obj(v, 'radio') };
	const network = oneOf(o.network, 'radio.network', ['home', 'shared'] as const);
	const sharedSsid = str(o.sharedSsid, 'radio.sharedSsid', 32);
	const ssidBytes = Buffer.byteLength(sharedSsid, 'utf8');
	if (ssidBytes < 1 || ssidBytes > 32) fail('radio.sharedSsid: must be 1..32 bytes (UTF-8)');
	const sharedPass = str(o.sharedPass, 'radio.sharedPass', 63);
	if (sharedPass.length && (sharedPass.length < 8 || !/^[\x20-\x7e]+$/.test(sharedPass))) fail('radio.sharedPass: must be empty or 8..63 printable ASCII characters');
	if (network === 'shared' && !sharedPass) fail('radio.sharedPass: required for network "shared" (8..63 characters)');
	return {
		mode: oneOf(o.mode, 'radio.mode', ['ble', 'wifi', 'off'] as const),
		network,
		hotspot: oneOf(o.hotspot, 'radio.hotspot', ['auto', 'onDemand'] as const),
		awakeMin: clampInt(o.awakeMin, 'radio.awakeMin', 1, 120),
		syncH: clampInt(o.syncH, 'radio.syncH', 0, 168),
		sharedSsid,
		sharedPass,
		lowTx: bool(o.lowTx, 'radio.lowTx'),
		bleIntervalS: clampInt(o.bleIntervalS, 'radio.bleIntervalS', 1, 10),
	};
}

/** PanelLedConfig (PROTOCOL.md "Panel LEDs"). Missing fields come from `base`; numbers are clamped. */
export function validatePanelLeds(v: unknown, base: PanelLedConfig = PANEL_LED_DEFAULTS): PanelLedConfig {
	const o = { ...base, ...obj(v, 'panelLeds') };
	return {
		mode: oneOf(o.mode, 'panelLeds.mode', ['on', 'idle', 'night', 'off'] as const),
		idleS: clampInt(o.idleS, 'panelLeds.idleS', 2, 60),
		nightPct: clampInt(o.nightPct, 'panelLeds.nightPct', 1, 100),
		nightFrom: clampInt(o.nightFrom, 'panelLeds.nightFrom', 0, 23),
		nightTo: clampInt(o.nightTo, 'panelLeds.nightTo', 0, 23),
	};
}

/** Numbers that clamp to 0.1 steps (firmware rule). */
const clampTenth = (v: unknown, path: string, min: number, max: number): number => Math.min(max, Math.max(min, Math.round(num(v, path) * 10) / 10));

/** DriveConfig (PROTOCOL.md "Drive voltage"). Missing fields from `base`; maxV 12..13.5, setV 12..maxV, iLimitA 1..8 (0.1 steps). */
export function validateDrive(v: unknown, base: DriveConfig = DRIVE_DEFAULTS): DriveConfig {
	const o = { ...base, ...obj(v, 'drive') };
	if (typeof o.colorComp !== 'boolean') fail('drive.colorComp: expected a boolean');
	const maxV = clampTenth(o.maxV, 'drive.maxV', DRIVE_NOMINAL_V, DRIVE_ABS_MAX_V);
	return {
		mode: oneOf(o.mode, 'drive.mode', ['auto', 'manual'] as const),
		setV: Math.min(maxV, clampTenth(o.setV, 'drive.setV', DRIVE_NOMINAL_V, DRIVE_ABS_MAX_V)),
		maxV,
		colorComp: o.colorComp,
		iLimitA: clampTenth(o.iLimitA, 'drive.iLimitA', 1, 8),
	};
}

/** POST /api/radio body, WS / BLE {"type":"radio",...}. */
export function validateRadioRequest(v: unknown): RadioRequest {
	const o = obj(v, 'radio');
	const op = oneOf(o.op, 'op', ['wake', 'hotspot', 'sleep'] as const);
	return o.min === undefined ? { op } : { op, min: clampInt(o.min, 'min', 1, 120) };
}

/** WS {"type":"subscribe","hz":N,"awake"?:bool}: hz 0..20. */
export function validateSubscribe(v: unknown): { hz: number; awake: boolean } {
	const o = obj(v, 'subscribe');
	const hz = int(o.hz, 'hz', 0, 20);
	return { hz, awake: o.awake === undefined ? false : bool(o.awake, 'awake') };
}

/**
 * StripConfig.position = physical mounting order (0 = front). Given positions must be unique and
 * 0..n-1; strips without one get the free positions in id order.
 */
function normalizePositions(strips: { id: number; position?: number }[]): void {
	const n = strips.length;
	const used = new Set<number>();
	for (const s of strips) {
		if (s.position === undefined) continue;
		if (s.position >= n) fail(`strips: position ${s.position} out of range 0..${n - 1}`);
		if (used.has(s.position)) fail(`strips: duplicate position ${s.position}`);
		used.add(s.position);
	}
	const free = [...Array(n).keys()].filter((p) => !used.has(p));
	for (const s of [...strips].sort((a, b) => a.id - b.id)) if (s.position === undefined) s.position = free.shift();
}

export function validateStatePatch(v: unknown): StatePatch {
	const o = obj(v, 'state');
	const p: StatePatch = {};
	if (o.power !== undefined) p.power = bool(o.power, 'power');
	if (o.mode !== undefined) {
		if (!['off', 'static', 'schedule', 'preview'].includes(o.mode as string)) fail('mode: must be off, static, schedule or preview');
		p.mode = o.mode as StatePatch['mode'];
	}
	if (o.master !== undefined) p.master = num(o.master, 'master', 0, 1);
	if (o.effectsEnabled !== undefined) p.effectsEnabled = bool(o.effectsEnabled, 'effectsEnabled');
	if (o.effectsLevel !== undefined) p.effectsLevel = num(o.effectsLevel, 'effectsLevel', 0, 1);
	if (o.static !== undefined) p.static = validateStaticStrips(o.static, 'static');
	if (o.staticEffect !== undefined) p.staticEffect = validateEffect(o.staticEffect, 'staticEffect');
	if (o.preview !== undefined) {
		if (o.preview === null) p.preview = null;
		else {
			const pr = obj(o.preview, 'preview');
			p.preview = {
				tod: num(pr.tod, 'preview.tod', 0, 86399.999),
				speed: num(pr.speed, 'preview.speed', 0, 86400),
				timeoutS: num(pr.timeoutS ?? 0, 'preview.timeoutS', 0, 86400),
			};
		}
	}
	if (o.scene !== undefined) p.scene = int(o.scene, 'scene', 0, MAX_SCENES - 1);
	return p;
}

function validateStaticStrips(v: unknown, path: string): StaticStrip[] {
	return arr(v, path, MAX_STRIPS).map((s, i) => {
		const p = `${path}[${i}]`;
		const so = obj(s, p);
		return { strip: int(so.strip, `${p}.strip`, 0, MAX_STRIPS - 1), c: validateColor(so.c, `${p}.c`), i: num(so.i, `${p}.i`, 0, 1) };
	});
}

export function validateScenes(v: unknown): Scene[] {
	return arr(v, 'scenes', MAX_SCENES).map((s, i) => {
		const p = `scenes[${i}]`;
		const so = obj(s, p);
		return { name: str(so.name, `${p}.name`, 32), strips: validateStaticStrips(so.strips, `${p}.strips`), effect: validateEffect(so.effect, `${p}.effect`) };
	});
}

export function validateTimeSet(v: unknown): TimeSet {
	const o = obj(v, 'time');
	const t: TimeSet = { epoch: num(o.epoch, 'epoch', 0, 4102444800) };
	if (o.tz !== undefined) t.tz = str(o.tz, 'tz', 64);
	return t;
}

export function validateWifi(v: unknown): WifiSet {
	const o = obj(v, 'wifi');
	return { ssid: str(o.ssid, 'ssid', 32), pass: str(o.pass ?? '', 'pass', 64) };
}
