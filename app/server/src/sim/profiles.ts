import { EFFECT_NONE, type DriverKind, defaultConfig, defaultSchedule, makeStrip, type Color, type DeviceConfig, type Scene, type Schedule } from '@aqualight/shared';

export interface SimProfile {
	name: string;
	/** Driver boards of this tank: 'regulated' = rev F (15 V input, TPS55289 + INA226), 'fixed' = rev E. Default fixed. */
	driver?: DriverKind;
	config(tz: string): DeviceConfig;
	schedule(): Schedule;
}

/** Four stored scenes for the front-panel MODE button, built for a strip layout. */
export function defaultScenes(cfg: DeviceConfig): Scene[] {
	const all = (c: Color, i: number) => cfg.strips.map((s) => ({ strip: s.id, c: { ...c }, i }));
	return [
		{ name: 'Daylight', strips: all({ r: 0.6, g: 0.7, b: 1, w: 1, ww: 0.3 }, 1), effect: { ...EFFECT_NONE } },
		{
			name: 'Actinic',
			strips: all({ r: 0.05, g: 0.1, b: 1, w: 0.15, ww: 0 }, 0.8),
			effect: { type: 'caustics', level: 0.3, hueVar: 0.1, speed: 1, outerPeriodS: 45, innerPeriodS: 3, outerDepth: 0.4, innerDepth: 0.5, seed: 7 },
		},
		{
			name: 'Sunset',
			strips: all({ r: 1, g: 0.35, b: 0.08, w: 0.1, ww: 0.6 }, 0.6),
			effect: { type: 'clouds', level: 0.4, hueVar: 0.2, speed: 1, outerPeriodS: 60, innerPeriodS: 4, outerDepth: 0.5, innerDepth: 0.3, seed: 4 },
		},
		{
			name: 'Moonlight',
			strips: all({ r: 0, g: 0.05, b: 0.6, w: 0, ww: 0 }, 0.25),
			effect: { type: 'shimmer', level: 0.5, hueVar: 0.1, speed: 1, outerPeriodS: 90, innerPeriodS: 6, outerDepth: 0.5, innerDepth: 0.4, seed: 3 },
		},
	];
}

const base = (name: string, tz: string, strips: DeviceConfig['strips']): DeviceConfig => ({ ...defaultConfig(name), strips, tz });

/** Built-in simulated tanks. Sim n uses PROFILES[n % length]; names get a suffix after the first lap. */
export const PROFILES: SimProfile[] = [
	{
		// 48" panel: white + RGB + 2x RGBW on module 0, RGBWW accent on module 1
		name: 'Living room reef 48in',
		driver: 'regulated',
		config: (tz) =>
			base('Living room reef 48in', tz, [
				makeStrip(0, 'White', 'white', 0, 48, 1),
				makeStrip(1, 'RGB', 'rgb', 4, 48, 1),
				makeStrip(2, 'RGBW front', 'rgbw', 8, 48, 2),
				makeStrip(3, 'RGBW back', 'rgbw', 12, 48, 2),
				{ ...makeStrip(4, 'RGBWW sump', 'rgbww', 16, 24, 1) },
			]),
		schedule: () => {
			const s = defaultSchedule();
			const rgb = s.timelines.find((t) => t.strip === 1)!;
			s.timelines.push({ strip: 4, keys: rgb.keys.map((k) => ({ ...k, c: { ...k.c, ww: k.c.r * 0.5 } })) });
			return s;
		},
	},
	{
		// 18" nano: shorter RGB + RGBW strips, one module
		name: 'Office nano 18in',
		config: (tz) =>
			base('Office nano 18in', tz, [makeStrip(0, 'RGBW main', 'rgbw', 0, 18, 2), makeStrip(1, 'RGB accent', 'rgb', 4, 18, 1)]),
		schedule: () => {
			const s = defaultSchedule();
			s.name = 'Nano day';
			s.timelines = [
				{ strip: 0, keys: s.timelines.find((t) => t.strip === 2)!.keys },
				{ strip: 1, keys: s.timelines.find((t) => t.strip === 1)!.keys },
			];
			return s;
		},
	},
	{
		// 36" planted: two white strips + one RGB
		name: 'Bedroom planted 36in',
		config: (tz) =>
			base('Bedroom planted 36in', tz, [
				makeStrip(0, 'White front', 'white', 0, 36, 2),
				makeStrip(1, 'White back', 'white', 4, 36, 2),
				makeStrip(2, 'RGB', 'rgb', 8, 36, 1),
			]),
		schedule: () => {
			const s = defaultSchedule();
			s.name = 'Planted day';
			const white = s.timelines.find((t) => t.strip === 0)!.keys;
			s.timelines = [
				{ strip: 0, keys: white },
				{ strip: 1, keys: white.map((k) => ({ ...k, i: k.i * 0.8 })) },
				{ strip: 2, keys: s.timelines.find((t) => t.strip === 1)!.keys },
			];
			s.effects = s.effects.filter((e) => e.effect.type !== 'caustics');
			return s;
		},
	},
	{
		// 24" frag tank: 2x RGBW
		name: 'Frag tank 24in',
		config: (tz) => base('Frag tank 24in', tz, [makeStrip(0, 'RGBW left', 'rgbw', 0, 24, 2), makeStrip(1, 'RGBW right', 'rgbw', 4, 24, 2)]),
		schedule: () => {
			const s = defaultSchedule();
			s.name = 'Frag day';
			s.timelines = [
				{ strip: 0, keys: s.timelines.find((t) => t.strip === 2)!.keys },
				{ strip: 1, keys: s.timelines.find((t) => t.strip === 3)!.keys },
			];
			return s;
		},
	},
];

export function profileFor(index: number): SimProfile {
	const p = PROFILES[index % PROFILES.length];
	const lap = Math.floor(index / PROFILES.length);
	if (lap === 0) return p;
	const name = `${p.name} #${lap + 1}`;
	return { name, driver: p.driver, config: (tz) => ({ ...p.config(tz), name }), schedule: p.schedule };
}
