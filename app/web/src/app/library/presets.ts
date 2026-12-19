/**
 * Built-in curated presets. Device-agnostic: every keyframe describes the LOOK
 * (what the light should appear as), and adapt.ts maps it onto each strip type.
 *
 * To add a preset: append to SCENES / PROGRAMS / EFFECTS below. Ids must be unique
 * and stable (user drafts and programs reference them).
 */
import type { Ease, EffectParams, EffectType } from '../core/shared';

/** Abstract light look. All values linear 0..1. */
export interface Look {
	/** Colored (chroma) part, linear RGB. */
	rgb: [number, number, number];
	/** Cool / neutral white amount (W channel tint). */
	white: number;
	/** Warm white amount (WW channel tint). */
	warm: number;
	/** Overall intensity. */
	i: number;
}

export interface LookKey {
	/** Time of day, seconds. */
	t: number;
	look: Look;
	ease?: Ease;
}

/** Which strips an effect window targets. Roles come from strip names / order (see adapt.ts). */
export type StripRole = 'front' | 'back';

export interface EffectWindowTemplate {
	from: number;
	to: number;
	fadeS: number;
	/** Limit to strips with this role (all strips if omitted, or if the tank has no such strip). */
	role?: StripRole;
	effect: EffectParams;
}

export type PresetKind = 'scene' | 'program' | 'effect';

interface PresetBase {
	id: string;
	name: string;
	description: string;
	tags: string[];
	/**
	 * How much white the back strips trade for actinic blue/violet (0..1); front strips
	 * get a bit more white in return. Default 0.3.
	 */
	backActinic?: number;
}

export interface ScenePreset extends PresetBase {
	kind: 'scene';
	look: Look;
	effect?: EffectParams;
}

export interface ProgramPreset extends PresetBase {
	kind: 'program';
	keys: LookKey[];
	effects: EffectWindowTemplate[];
	transitionMs?: number;
}

export interface EffectPreset extends PresetBase {
	kind: 'effect';
	effect: EffectParams;
	/** CSS colors for the card swatch. */
	swatch: string[];
}

export type Preset = ScenePreset | ProgramPreset | EffectPreset;

// ---------------------------------------------------------------- helpers
export const h = (hh: number, mm = 0): number => hh * 3600 + mm * 60;

export const look = (r: number, g: number, b: number, white = 0, warm = 0, i = 1): Look => ({ rgb: [r, g, b], white, warm, i });

const key = (t: number, l: Look, ease: Ease = 'smooth'): LookKey => ({ t, look: l, ease });

export function fx(type: EffectType, p: Partial<Omit<EffectParams, 'type'>> = {}): EffectParams {
	return {
		type,
		level: 0.5,
		hueVar: 0.2,
		speed: 1,
		outerPeriodS: 60,
		innerPeriodS: 4,
		outerDepth: 0.5,
		innerDepth: 0.5,
		seed: 1,
		...p,
	};
}

// ---------------------------------------------------------------- shared looks
const MOON = look(0.0, 0.03, 0.16, 0, 0, 0.22);
const MOON_DIM = look(0.0, 0.02, 0.12, 0, 0, 0.12);
const PREDAWN = look(0.04, 0.0, 0.22, 0, 0, 0.3);
const SUNRISE = look(1.0, 0.32, 0.05, 0, 0.3, 0.45);
const MORNING = look(0.55, 0.5, 0.6, 0.35, 0.35, 0.75);
const REEF_NOON = look(0.12, 0.3, 1.0, 1.0, 0, 1);
const SUNSET = look(1.0, 0.3, 0.08, 0, 0.35, 0.55);
const DUSK = look(0.25, 0.04, 0.5, 0, 0, 0.35);

// ---------------------------------------------------------------- effects library
const NIGHT_SHIMMER = fx('shimmer', { level: 0.4, hueVar: 0.1, outerPeriodS: 90, innerPeriodS: 6, outerDepth: 0.5, innerDepth: 0.4, seed: 3 });
const DAY_CAUSTICS = fx('caustics', { level: 0.5, hueVar: 0.2, outerPeriodS: 45, innerPeriodS: 3, outerDepth: 0.4, innerDepth: 0.6, seed: 7 });

export const EFFECTS: EffectPreset[] = [
	{
		id: 'fx-moon-shimmer',
		kind: 'effect',
		name: 'Moon shimmer',
		description: 'Soft, slow brightness ripple — moonlight through a calm surface.',
		tags: ['night', 'calm'],
		effect: NIGHT_SHIMMER,
		swatch: ['#06142e', '#14366b', '#0a2148'],
	},
	{
		id: 'fx-sun-caustics',
		kind: 'effect',
		name: 'Sun caustics',
		description: 'Dancing caustic flicker of sunlight on shallow water.',
		tags: ['day', 'reef', 'lagoon'],
		effect: DAY_CAUSTICS,
		swatch: ['#3fd3e6', '#e9fbff', '#2aa6c8', '#d4f6ff'],
	},
	{
		id: 'fx-passing-clouds',
		kind: 'effect',
		name: 'Passing clouds',
		description: 'Clouds drift over the sun: long, soft dimming spells.',
		tags: ['day', 'natural'],
		effect: fx('clouds', { level: 0.6, hueVar: 0.15, outerPeriodS: 240, innerPeriodS: 8, outerDepth: 0.7, innerDepth: 0.3, seed: 11 }),
		swatch: ['#dfeaf2', '#7f93a3', '#e9f2f8', '#94a7b5'],
	},
	{
		id: 'fx-thunderstorm',
		kind: 'effect',
		name: 'Thunderstorm',
		description: 'Dark, heavy sky with random lightning flashes.',
		tags: ['storm', 'dramatic'],
		effect: fx('storm', { level: 0.8, hueVar: 0.1, outerPeriodS: 120, innerPeriodS: 7, outerDepth: 0.8, innerDepth: 1, seed: 21 }),
		swatch: ['#1b2433', '#3a4a60', '#ffffff', '#222c3c'],
	},
	{
		id: 'fx-breathe',
		kind: 'effect',
		name: 'Slow breathe',
		description: 'Gentle, meditative rise and fall of brightness.',
		tags: ['calm', 'ambient'],
		effect: fx('breathe', { level: 0.6, hueVar: 0, outerPeriodS: 12, innerPeriodS: 4, outerDepth: 0.6, innerDepth: 0, seed: 5 }),
		swatch: ['#0c2b44', '#38d6c9', '#0c2b44'],
	},
	{
		id: 'fx-hue-drift',
		kind: 'effect',
		name: 'Hue drift',
		description: 'Colors wander slowly around the wheel — great for showpiece tanks.',
		tags: ['color', 'ambient'],
		effect: fx('hueDrift', { level: 0.6, hueVar: 0.6, outerPeriodS: 180, innerPeriodS: 6, outerDepth: 0.5, innerDepth: 0.3, seed: 13 }),
		swatch: ['#3a7bff', '#8a3dff', '#2fd1c4', '#3a7bff'],
	},
	{
		id: 'fx-twinkle',
		kind: 'effect',
		name: 'Bioluminescent twinkle',
		description: 'Random sparkles like plankton glowing in the dark.',
		tags: ['night', 'sparkle'],
		effect: fx('twinkle', { level: 0.6, hueVar: 0.4, outerPeriodS: 60, innerPeriodS: 2, outerDepth: 0.3, innerDepth: 0.8, seed: 17 }),
		swatch: ['#020a1e', '#2bd9ff', '#04122e', '#8af7ff', '#020a1e'],
	},
	{
		id: 'fx-gentle-ripple',
		kind: 'effect',
		name: 'Gentle ripple',
		description: 'Subtle caustics for planted tanks and calm daylight.',
		tags: ['day', 'subtle', 'planted'],
		effect: fx('caustics', { level: 0.25, hueVar: 0.05, outerPeriodS: 60, innerPeriodS: 4, outerDepth: 0.2, innerDepth: 0.4, seed: 9 }),
		swatch: ['#cfe9d8', '#f3fff6', '#bfe3cc'],
	},
];

// ---------------------------------------------------------------- scenes
export const SCENES: ScenePreset[] = [
	{
		id: 'scene-reef-14k',
		kind: 'scene',
		name: 'Reef Daylight 14K',
		description: 'Crisp 14,000 K reef white with a blue lean. Corals look clean and bright.',
		tags: ['reef', 'day', 'bright'],
		look: look(0.12, 0.3, 1.0, 1.0, 0, 1),
		effect: { ...DAY_CAUSTICS, level: 0.35 },
	},
	{
		id: 'scene-actinic-pop',
		kind: 'scene',
		name: 'Actinic Pop',
		description: 'Blue / violet heavy with a touch of white — makes coral fluorescence glow.',
		tags: ['reef', 'fluorescence', 'blue'],
		backActinic: 0.6,
		look: look(0.38, 0.08, 1.0, 0.25, 0, 0.9),
	},
	{
		id: 'scene-tropical-lagoon',
		kind: 'scene',
		name: 'Tropical Lagoon',
		description: 'Turquoise shallows with sunlit caustics rippling over the sand.',
		tags: ['lagoon', 'day', 'turquoise'],
		look: look(0.05, 0.8, 0.85, 0.5, 0, 0.95),
		effect: fx('caustics', { level: 0.65, hueVar: 0.25, outerPeriodS: 40, innerPeriodS: 2.5, outerDepth: 0.4, innerDepth: 0.7, seed: 7 }),
	},
	{
		id: 'scene-amazon-blackwater',
		kind: 'scene',
		name: 'Amazon Blackwater',
		description: 'Warm, tannin-stained amber light, low and moody, like a rainforest stream.',
		tags: ['freshwater', 'warm', 'low'],
		backActinic: 0,
		look: look(1.0, 0.42, 0.06, 0, 0.6, 0.45),
		effect: fx('shimmer', { level: 0.25, hueVar: 0.05, outerPeriodS: 120, innerPeriodS: 7, outerDepth: 0.4, innerDepth: 0.3, seed: 4 }),
	},
	{
		id: 'scene-planted-lush',
		kind: 'scene',
		name: 'Planted Tank Lush',
		description: 'High red and green with crisp white: plants look vivid and saturated.',
		tags: ['planted', 'freshwater', 'bright'],
		backActinic: 0,
		look: look(0.9, 0.75, 0.2, 1.0, 0.3, 1),
	},
	{
		id: 'scene-moonlight-shimmer',
		kind: 'scene',
		name: 'Moonlight Shimmer',
		description: 'Cool, dim moonlight with a slow ripple. Safe for night viewing.',
		tags: ['night', 'blue', 'calm'],
		look: look(0.02, 0.08, 0.35, 0.03, 0, 0.35),
		effect: NIGHT_SHIMMER,
	},
	{
		id: 'scene-bioluminescent-night',
		kind: 'scene',
		name: 'Bioluminescent Night',
		description: 'Deep blue darkness with cyan sparkles twinkling like glowing plankton.',
		tags: ['night', 'sparkle', 'blue'],
		look: look(0.0, 0.1, 0.6, 0, 0, 0.3),
		effect: fx('twinkle', { level: 0.7, hueVar: 0.4, outerPeriodS: 60, innerPeriodS: 2, outerDepth: 0.3, innerDepth: 0.9, seed: 17 }),
	},
	{
		id: 'scene-golden-hour',
		kind: 'scene',
		name: 'Golden Hour',
		description: 'Low, warm sunlight with a hint of pink — beautiful for viewing in the evening.',
		tags: ['warm', 'evening'],
		backActinic: 0.1,
		look: look(1.0, 0.45, 0.12, 0, 0.7, 0.75),
		effect: fx('shimmer', { level: 0.2, hueVar: 0.1, outerPeriodS: 80, innerPeriodS: 5, outerDepth: 0.3, innerDepth: 0.3, seed: 8 }),
	},
	{
		id: 'scene-deep-ocean',
		kind: 'scene',
		name: 'Deep Ocean',
		description: 'Thirty meters down: dim, saturated blue with faint caustics.',
		tags: ['blue', 'low', 'reef'],
		backActinic: 0.5,
		look: look(0.0, 0.18, 1.0, 0.1, 0, 0.55),
		effect: fx('caustics', { level: 0.25, hueVar: 0.1, outerPeriodS: 70, innerPeriodS: 5, outerDepth: 0.3, innerDepth: 0.4, seed: 12 }),
	},
	{
		id: 'scene-daylight-6500',
		kind: 'scene',
		name: 'Clean Daylight 6500K',
		description: 'Neutral full-spectrum white. True colors for photos and maintenance.',
		tags: ['neutral', 'bright', 'freshwater'],
		backActinic: 0,
		look: look(0.15, 0.15, 0.2, 1.0, 0.25, 1),
	},
];

// ---------------------------------------------------------------- programs (full day)
export const PROGRAMS: ProgramPreset[] = [
	{
		id: 'prog-reef-14k',
		kind: 'program',
		name: 'Reef Daylight 14K',
		description: 'Classic reef day: blue dawn, 14K noon with caustics, violet dusk, moonlight shimmer.',
		tags: ['reef', 'day cycle'],
		keys: [
			key(h(0), MOON),
			key(h(6, 30), PREDAWN),
			key(h(7, 30), look(0.45, 0.2, 0.9, 0.1, 0.1, 0.55)),
			key(h(9), look(0.15, 0.3, 1.0, 0.6, 0, 0.85)),
			key(h(12), REEF_NOON),
			key(h(16), look(0.15, 0.3, 1.0, 0.9, 0, 0.95)),
			key(h(18, 30), look(0.35, 0.15, 1.0, 0.2, 0, 0.6)),
			key(h(20), DUSK),
			key(h(21, 30), MOON),
		],
		effects: [
			{ from: h(10), to: h(16), fadeS: 1800, effect: DAY_CAUSTICS },
			{ from: h(21, 30), to: h(6), fadeS: 900, effect: NIGHT_SHIMMER },
		],
	},
	{
		id: 'prog-actinic-pop',
		kind: 'program',
		name: 'Actinic Pop',
		description: 'Blue / violet all day for maximum fluorescence, with a midday white punch.',
		tags: ['reef', 'fluorescence', 'day cycle'],
		backActinic: 0.6,
		keys: [
			key(h(0), MOON),
			key(h(7), PREDAWN),
			key(h(8, 30), look(0.4, 0.06, 1.0, 0.05, 0, 0.7)),
			key(h(11, 30), look(0.35, 0.1, 1.0, 0.35, 0, 0.85)),
			key(h(13), look(0.25, 0.2, 1.0, 0.85, 0, 1)),
			key(h(15), look(0.38, 0.08, 1.0, 0.2, 0, 0.85)),
			key(h(19), look(0.45, 0.05, 1.0, 0, 0, 0.6)),
			key(h(21), look(0.15, 0.02, 0.6, 0, 0, 0.3)),
			key(h(22), MOON),
		],
		effects: [
			{ from: h(12), to: h(14), fadeS: 1200, effect: fx('shimmer', { level: 0.3, hueVar: 0.15, outerPeriodS: 50, innerPeriodS: 4, seed: 2 }) },
			{ from: h(22), to: h(7), fadeS: 900, effect: NIGHT_SHIMMER },
		],
	},
	{
		id: 'prog-tropical-lagoon',
		kind: 'program',
		name: 'Tropical Lagoon',
		description: 'Bright turquoise shallows: strong caustics all day, warm sunset, starry blue night.',
		tags: ['lagoon', 'day cycle', 'turquoise'],
		keys: [
			key(h(0), MOON),
			key(h(6), PREDAWN),
			key(h(7), SUNRISE),
			key(h(8, 30), look(0.1, 0.7, 0.8, 0.4, 0.2, 0.8)),
			key(h(12), look(0.05, 0.8, 0.85, 0.6, 0, 1)),
			key(h(17), look(0.15, 0.7, 0.75, 0.4, 0.2, 0.85)),
			key(h(18, 45), SUNSET),
			key(h(19, 45), DUSK),
			key(h(21), MOON),
		],
		effects: [
			{
				from: h(8),
				to: h(18),
				fadeS: 2400,
				effect: fx('caustics', { level: 0.7, hueVar: 0.25, outerPeriodS: 40, innerPeriodS: 2.5, outerDepth: 0.4, innerDepth: 0.7, seed: 7 }),
			},
			{ from: h(21), to: h(6), fadeS: 900, effect: fx('twinkle', { level: 0.3, hueVar: 0.3, innerPeriodS: 3, innerDepth: 0.5, seed: 19 }) },
		],
	},
	{
		id: 'prog-amazon-blackwater',
		kind: 'program',
		name: 'Amazon Blackwater',
		description: 'Low amber canopy light, slow clouds at midday, near-dark night.',
		tags: ['freshwater', 'warm', 'day cycle'],
		backActinic: 0,
		keys: [
			key(h(0), look(0.08, 0.02, 0.1, 0, 0, 0.06)),
			key(h(7), look(0.08, 0.02, 0.1, 0, 0, 0.06)),
			key(h(8, 30), look(1.0, 0.3, 0.04, 0, 0.4, 0.25)),
			key(h(11), look(1.0, 0.45, 0.08, 0, 0.6, 0.5)),
			key(h(16), look(1.0, 0.42, 0.06, 0, 0.6, 0.5)),
			key(h(18, 30), look(1.0, 0.25, 0.03, 0, 0.3, 0.22)),
			key(h(20), look(0.08, 0.02, 0.1, 0, 0, 0.06)),
		],
		effects: [
			{
				from: h(11),
				to: h(16),
				fadeS: 1800,
				effect: fx('clouds', { level: 0.4, hueVar: 0.05, outerPeriodS: 300, innerPeriodS: 9, outerDepth: 0.6, innerDepth: 0.2, seed: 6 }),
			},
			{ from: h(8), to: h(19), fadeS: 1800, effect: fx('shimmer', { level: 0.2, hueVar: 0.05, outerPeriodS: 120, innerPeriodS: 7, seed: 4 }) },
		],
	},
	{
		id: 'prog-planted-lush',
		kind: 'program',
		name: 'Planted Tank Lush',
		description: '8-hour photoperiod with a siesta. High red / green and crisp white for growth and color.',
		tags: ['planted', 'freshwater', 'day cycle'],
		backActinic: 0,
		keys: [
			key(h(0), MOON_DIM),
			key(h(9), MOON_DIM),
			key(h(10), SUNRISE),
			key(h(11), look(0.9, 0.75, 0.2, 1.0, 0.3, 1)),
			key(h(14), look(0.9, 0.75, 0.2, 1.0, 0.3, 1)),
			key(h(14, 30), look(0.8, 0.6, 0.25, 0.4, 0.3, 0.45)),
			key(h(16), look(0.8, 0.6, 0.25, 0.4, 0.3, 0.45)),
			key(h(16, 30), look(0.9, 0.75, 0.2, 1.0, 0.3, 1)),
			key(h(19), look(0.9, 0.7, 0.2, 0.8, 0.4, 0.9)),
			key(h(20), SUNSET),
			key(h(21), MOON_DIM),
		],
		effects: [
			{
				from: h(11),
				to: h(19),
				fadeS: 1800,
				effect: fx('caustics', { level: 0.25, hueVar: 0.05, outerPeriodS: 60, innerPeriodS: 4, outerDepth: 0.2, innerDepth: 0.4, seed: 9 }),
			},
		],
	},
	{
		id: 'prog-thunderstorm',
		kind: 'program',
		name: 'Thunderstorm Afternoon',
		description: 'Bright morning, clouds roll in after lunch, a storm with lightning, then a clear sunset.',
		tags: ['storm', 'dramatic', 'day cycle'],
		keys: [
			key(h(0), MOON),
			key(h(6, 30), PREDAWN),
			key(h(7, 30), SUNRISE),
			key(h(9), MORNING),
			key(h(12), look(0.15, 0.3, 0.9, 1.0, 0.1, 1)),
			key(h(14), look(0.3, 0.35, 0.55, 0.5, 0, 0.55)),
			key(h(15), look(0.2, 0.25, 0.45, 0.2, 0, 0.3)),
			key(h(16, 30), look(0.25, 0.3, 0.6, 0.4, 0, 0.5)),
			key(h(18), look(0.3, 0.35, 0.8, 0.8, 0.2, 0.85)),
			key(h(19, 15), SUNSET),
			key(h(20, 15), DUSK),
			key(h(21, 30), MOON),
		],
		effects: [
			{
				from: h(13),
				to: h(17, 30),
				fadeS: 2400,
				effect: fx('clouds', { level: 0.8, hueVar: 0.1, outerPeriodS: 180, innerPeriodS: 8, outerDepth: 0.8, innerDepth: 0.3, seed: 11 }),
			},
			{
				from: h(14, 30),
				to: h(16, 30),
				fadeS: 900,
				effect: fx('storm', { level: 0.9, hueVar: 0.1, outerPeriodS: 120, innerPeriodS: 6, outerDepth: 0.7, innerDepth: 1, seed: 21 }),
			},
			{ from: h(21, 30), to: h(6, 30), fadeS: 900, effect: NIGHT_SHIMMER },
		],
	},
	{
		id: 'prog-golden-hour',
		kind: 'program',
		name: 'Golden Hour',
		description: 'Long, warm sunrise and sunset ramps around a soft neutral day.',
		tags: ['warm', 'natural', 'day cycle'],
		backActinic: 0.15,
		keys: [
			key(h(0), MOON),
			key(h(6), PREDAWN),
			key(h(7), look(1.0, 0.25, 0.08, 0, 0.3, 0.35)),
			key(h(8, 30), look(1.0, 0.5, 0.15, 0, 0.8, 0.75)),
			key(h(11), look(0.3, 0.3, 0.35, 0.8, 0.5, 0.95)),
			key(h(15), look(0.3, 0.3, 0.35, 0.8, 0.5, 0.95)),
			key(h(17, 30), look(1.0, 0.5, 0.15, 0, 0.8, 0.8)),
			key(h(19), look(1.0, 0.3, 0.12, 0, 0.4, 0.5)),
			key(h(20), look(0.6, 0.1, 0.35, 0, 0, 0.3)),
			key(h(21), MOON),
		],
		effects: [
			{ from: h(8), to: h(18), fadeS: 2400, effect: fx('shimmer', { level: 0.2, hueVar: 0.1, outerPeriodS: 80, innerPeriodS: 5, seed: 8 }) },
			{ from: h(21), to: h(6), fadeS: 900, effect: NIGHT_SHIMMER },
		],
	},
	{
		id: 'prog-deep-ocean',
		kind: 'program',
		name: 'Deep Ocean',
		description: 'Dim, saturated blue world all day with faint caustics; very dark night.',
		tags: ['blue', 'low', 'reef', 'day cycle'],
		backActinic: 0.5,
		keys: [
			key(h(0), MOON_DIM),
			key(h(7), MOON_DIM),
			key(h(9), look(0.0, 0.15, 1.0, 0.05, 0, 0.4)),
			key(h(12), look(0.0, 0.18, 1.0, 0.15, 0, 0.55)),
			key(h(17), look(0.0, 0.15, 1.0, 0.1, 0, 0.45)),
			key(h(19), look(0.05, 0.05, 0.7, 0, 0, 0.25)),
			key(h(20, 30), MOON_DIM),
		],
		effects: [
			{
				from: h(9),
				to: h(18),
				fadeS: 1800,
				effect: fx('caustics', { level: 0.3, hueVar: 0.1, outerPeriodS: 70, innerPeriodS: 5, outerDepth: 0.3, innerDepth: 0.4, seed: 12 }),
			},
			{ from: h(20, 30), to: h(7), fadeS: 900, effect: fx('breathe', { level: 0.3, outerPeriodS: 20, outerDepth: 0.4, seed: 5 }) },
		],
	},
	{
		id: 'prog-bioluminescent',
		kind: 'program',
		name: 'Bioluminescent Reef',
		description: 'Reef day, then a deep-blue night full of twinkling plankton sparkles.',
		tags: ['reef', 'night', 'sparkle', 'day cycle'],
		backActinic: 0.4,
		keys: [
			key(h(0), look(0.0, 0.08, 0.5, 0, 0, 0.28)),
			key(h(6, 30), PREDAWN),
			key(h(8), look(0.4, 0.25, 0.9, 0.3, 0.1, 0.7)),
			key(h(12), REEF_NOON),
			key(h(17), look(0.15, 0.3, 1.0, 0.8, 0, 0.9)),
			key(h(19), look(0.35, 0.1, 1.0, 0.1, 0, 0.55)),
			key(h(20, 30), look(0.0, 0.08, 0.5, 0, 0, 0.28)),
		],
		effects: [
			{ from: h(10), to: h(16), fadeS: 1800, effect: DAY_CAUSTICS },
			{
				from: h(20, 30),
				to: h(6, 30),
				fadeS: 1200,
				effect: fx('twinkle', { level: 0.7, hueVar: 0.4, outerPeriodS: 60, innerPeriodS: 2, outerDepth: 0.3, innerDepth: 0.9, seed: 17 }),
			},
		],
	},
];

export const BUILTIN_PRESETS: Preset[] = [...PROGRAMS, ...SCENES, ...EFFECTS];

export function findPreset(id: string): Preset | undefined {
	return BUILTIN_PRESETS.find((p) => p.id === id);
}
