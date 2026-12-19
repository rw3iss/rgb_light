import type { Color, DeviceConfig, DeviceInfo, DeviceState, EffectParams, KnownDevice, Scene, Schedule, StripType } from './shared';

/** Everything the UI knows about one tank (device), merged from the server list, live state and lazy loads. */
export interface DeviceView {
	id: string;
	name: string;
	url: string;
	source: KnownDevice['source'] | 'demo' | 'ble';
	online: boolean;
	info: DeviceInfo | null;
	/** Latest live state (null until the first state message). */
	state: DeviceState | null;
	/** Loaded on demand (GET config). */
	config: DeviceConfig | null;
	/** `config` is the last copy saved in this browser (the tank was asleep): shape / strip types only, reload when awake. */
	configCached?: boolean;
	/** Loaded on demand (GET schedule) — the schedule currently on the device. */
	schedule: Schedule | null;
	/** Loaded on demand (GET scenes) — the front-panel scenes stored on the device. */
	scenes: Scene[] | null;
	/** Wall-clock ms when `state` was received. */
	stateAt: number;
	/** Wi-Fi asleep by radio policy (KnownDevice.asleep): last known state is kept; wake it to talk over HTTP. */
	asleep: boolean;
	/** Seen in BLE advertising by the server's BLE bridge in the last 2 minutes (KnownDevice.bleSeen). */
	bleSeen: boolean;
	/** Wall-clock ms when `info.radio` was received (sleepInS countdown base). */
	radioAt: number;
}

/** A record in a persisted collection. Every stored value carries updatedAt (epoch ms) for last-write-wins sync. */
export interface Stored<T> {
	key: string;
	updatedAt: number;
	/** Soft-delete marker so deletions sync too. */
	deleted?: boolean;
	value: T;
}

/** Persisted collections (IndexedDB object stores, mirrored to /api/store/:collection/:key). */
export type CollectionName = 'programs' | 'drafts' | 'settings' | 'colorSets';

/** A user program in "My programs" (library). Strip types snapshot lets it be edited without a tank. */
export interface UserProgram {
	id: string;
	name: string;
	description: string;
	/** Preset it came from, if any. */
	fromPreset?: string;
	schedule: Schedule;
	/** Config the program was authored against (strip ids / types). */
	config: DeviceConfig;
	createdAt: number;
}

/** Unpublished schedule edits for a tank (key = device id) or a user program (key = "program.<id>"; store keys allow [A-Za-z0-9_.-]). */
export interface ScheduleDraft {
	targetId: string;
	schedule: Schedule;
	/** JSON of the device schedule the draft started from — dirty check / diff base. */
	baseJson: string;
	source?: string;
}

export interface AppSettings {
	serverUrl: string;
	offline: boolean;
	theme: 'dark' | 'light';
	/** Device base URLs added by hand while offline (re-sent to the server when it comes back). */
	manualUrls: string[];
	/** Slow automatic camera orbit of the 3D tanks (dashboard cards follow it; the tank view has its own toggle). */
	autoRotate: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = { serverUrl: '', offline: false, theme: 'dark', manualUrls: [], autoRotate: true };

/** One strip of a color set: its static color and intensity, plus where / what it was on the source tank. */
export interface ColorSetStrip {
	/** Strip id on the tank it was saved from. */
	strip: number;
	/** Front (0) to back order on that tank. */
	position: number;
	type: StripType;
	name: string;
	c: Color;
	i: number;
}

/**
 * A saved static look for all strips at once (library "Color sets", collection 'colorSets').
 * Any tank can use it: strips are matched by type and front-to-back order (see library/color-sets.ts).
 */
export interface ColorSet {
	id: string;
	name: string;
	strips: ColorSetStrip[];
	/** Static effect saved with the set (null = applying it keeps the tank's effect). */
	effect: EffectParams | null;
	createdAt: number;
	updatedAt: number;
}
