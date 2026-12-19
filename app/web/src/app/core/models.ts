import type { DeviceConfig, DeviceInfo, DeviceState, KnownDevice, Scene, Schedule } from './shared';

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
	/** Loaded on demand (GET schedule) — the schedule currently on the device. */
	schedule: Schedule | null;
	/** Loaded on demand (GET scenes) — the front-panel scenes stored on the device. */
	scenes: Scene[] | null;
	/** Wall-clock ms when `state` was received. */
	stateAt: number;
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
export type CollectionName = 'programs' | 'drafts' | 'settings';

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
