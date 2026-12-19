import { MAX_EFFECT_WINDOWS, MAX_KEYS_PER_STRIP, defaultConfig, makeStrip, type DeviceConfig, type StripType } from '../core/shared';
import { SCENE_NAME_MAX, adaptPreset, applyEffectToSchedule, presetToScene, lookToStrip, previewGradient, roleLook, stripRoles } from './adapt';
import { BUILTIN_PRESETS, EFFECTS, PROGRAMS, SCENES, findPreset, look, type ProgramPreset } from './presets';

function cfgWith(...types: StripType[]): DeviceConfig {
	const c = defaultConfig('Test');
	c.strips = types.map((t, i) => makeStrip(i, `Strip ${i}`, t, i * 4));
	return c;
}

describe('lookToStrip', () => {
	const whiteLook = look(0, 0, 0, 1, 0, 1);
	const blueLook = look(0, 0.1, 1, 0, 0, 0.5);
	const warmLook = look(0, 0, 0, 0, 1, 1);

	it('white strip gets W only (rgb / ww zero)', () => {
		for (const l of [whiteLook, blueLook, warmLook]) {
			const { c } = lookToStrip('white', l);
			expect([c.r, c.g, c.b, c.ww]).toEqual([0, 0, 0, 0]);
		}
		expect(lookToStrip('white', whiteLook).c.w).toBe(1);
		// a deep blue night look mostly switches a white strip off
		expect(lookToStrip('white', blueLook).c.w).toBeLessThan(0.2);
	});

	it('rgb strip gets an RGB mix with w = 0', () => {
		const { c } = lookToStrip('rgb', whiteLook);
		expect(c.w).toBe(0);
		expect(c.ww).toBe(0);
		expect(Math.min(c.r, c.g, c.b)).toBeGreaterThan(0.85);
		const blue = lookToStrip('rgb', blueLook).c;
		expect(blue.b).toBeGreaterThan(blue.r);
		expect(blue.w).toBe(0);
	});

	it('rgbw strip splits white into W and keeps chroma in RGB', () => {
		const w = lookToStrip('rgbw', whiteLook).c;
		expect(w.w).toBeCloseTo(1, 3);
		expect(Math.max(w.r, w.g, w.b)).toBeLessThan(0.01);
		const blue = lookToStrip('rgbw', blueLook).c;
		expect(blue.w).toBe(0);
		expect(blue.b).toBe(1);
		const mix = lookToStrip('rgbw', look(0.2, 0.2, 1, 0.5, 0, 1)).c;
		expect(mix.w).toBeGreaterThan(0.5);
		expect(mix.b).toBeGreaterThan(mix.r);
	});

	it('rgbww strip puts warm into WW and cool into W', () => {
		const warm = lookToStrip('rgbww', warmLook).c;
		expect(warm.ww).toBe(1);
		expect(warm.w).toBe(0);
		expect(Math.max(warm.r, warm.g, warm.b)).toBe(0);
		const cool = lookToStrip('rgbww', whiteLook).c;
		expect(cool.w).toBeCloseTo(1, 3);
		expect(cool.ww).toBe(0);
	});

	it('normalizes to <= 1 and rounds to 4 decimals', () => {
		const { c, i } = lookToStrip('rgb', look(1, 1, 1, 1, 1, 0.123456));
		for (const v of [c.r, c.g, c.b, c.w, c.ww ?? 0]) {
			expect(v).toBeLessThanOrEqual(1);
			expect(Math.round(v * 1e4) / 1e4).toBe(v);
		}
		expect(i).toBe(0.1235);
	});
});

describe('strip roles', () => {
	it('uses names first, then order', () => {
		const c = defaultConfig();
		const roles = stripRoles(c.strips);
		expect(roles.get(2)).toBe('front'); // "RGBW front"
		expect(roles.get(3)).toBe('back'); // "RGBW back"
		expect(roles.get(0)).toBe('front'); // order: first half
		expect(stripRoles([makeStrip(0, 'Only', 'rgb', 0)]).get(0)).toBeNull();
	});

	it('back role trades white for blue', () => {
		const l = look(0.2, 0.2, 0.2, 1, 0.5, 1);
		const back = roleLook(l, 'back', 0.5);
		expect(back.white).toBeLessThan(l.white);
		expect(back.rgb[2]).toBeGreaterThan(l.rgb[2]);
		expect(roleLook(l, 'front', 0.5).white).toBe(1);
		expect(roleLook(l, null, 0.5)).toBe(l);
	});
});

describe('adaptPreset', () => {
	const configs: Record<string, DeviceConfig> = {
		default: defaultConfig(),
		white: cfgWith('white'),
		rgb: cfgWith('rgb', 'rgb'),
		rgbw: cfgWith('rgbw', 'rgbw', 'rgbw'),
		rgbww: cfgWith('rgbww', 'white', 'rgbww', 'rgb'),
	};

	it('has enough presets of each kind with unique ids', () => {
		expect(PROGRAMS.length).toBeGreaterThanOrEqual(8);
		expect(SCENES.length).toBeGreaterThanOrEqual(8);
		expect(EFFECTS.length).toBeGreaterThanOrEqual(7);
		const types = new Set(EFFECTS.map((e) => e.effect.type));
		for (const t of ['shimmer', 'caustics', 'clouds', 'storm', 'breathe', 'hueDrift', 'twinkle']) expect(types.has(t as never)).toBe(true);
		expect(new Set(BUILTIN_PRESETS.map((p) => p.id)).size).toBe(BUILTIN_PRESETS.length);
		expect(findPreset('prog-reef-14k')?.name).toBe('Reef Daylight 14K');
	});

	for (const [name, cfg] of Object.entries(configs)) {
		it(`every preset adapts to the ${name} config with a valid schedule`, () => {
			for (const p of BUILTIN_PRESETS) {
				const r = adaptPreset(p, cfg);
				expect(r.kind).toBe(p.kind);
				expect(r.schedule.version).toBe(1);
				expect(r.schedule.effects.length).toBeLessThanOrEqual(MAX_EFFECT_WINDOWS);
				for (const w of r.schedule.effects) {
					expect(w.from).toBeGreaterThanOrEqual(0);
					expect(w.to).toBeLessThan(86400);
				}
				if (p.kind === 'effect') {
					expect(r.schedule.timelines).toEqual([]);
					expect(r.effect).toEqual(p.effect);
					continue;
				}
				expect(r.schedule.timelines.map((t) => t.strip)).toEqual(cfg.strips.filter((s) => s.enabled).map((s) => s.id));
				expect(r.static.length).toBe(r.schedule.timelines.length);
				for (const tl of r.schedule.timelines) {
					const type = cfg.strips.find((s) => s.id === tl.strip)!.type;
					expect(tl.keys.length).toBeGreaterThanOrEqual(1);
					expect(tl.keys.length).toBeLessThanOrEqual(MAX_KEYS_PER_STRIP);
					for (let k = 1; k < tl.keys.length; k++) expect(tl.keys[k].t).toBeGreaterThan(tl.keys[k - 1].t);
					for (const key of tl.keys) {
						for (const v of [key.c.r, key.c.g, key.c.b, key.c.w, key.c.ww ?? 0, key.i]) {
							expect(Number.isFinite(v)).toBe(true);
							expect(v).toBeGreaterThanOrEqual(0);
							expect(v).toBeLessThanOrEqual(1);
						}
						if (type === 'white') expect(key.c.r + key.c.g + key.c.b + (key.c.ww ?? 0)).toBe(0);
						if (type === 'rgb') expect(key.c.w + (key.c.ww ?? 0)).toBe(0);
						if (type === 'rgbw') expect(key.c.ww).toBe(0);
					}
				}
			}
		});
	}

	it('skips disabled strips', () => {
		const cfg = defaultConfig();
		cfg.strips[1].enabled = false;
		const r = adaptPreset(findPreset('scene-reef-14k')!, cfg);
		expect(r.schedule.timelines.map((t) => t.strip)).toEqual([0, 2, 3]);
	});

	it('caps keys at MAX_KEYS_PER_STRIP and sorts unsorted keys', () => {
		const base = findPreset('prog-reef-14k') as ProgramPreset;
		const many: ProgramPreset = {
			...base,
			id: 'many',
			keys: Array.from({ length: 80 }, (_, k) => ({ t: (79 - k) * 600, look: look(0, 0, 1, 0, 0, 0.5) })),
		};
		const r = adaptPreset(many, defaultConfig());
		for (const tl of r.schedule.timelines) {
			expect(tl.keys.length).toBe(MAX_KEYS_PER_STRIP);
			expect(tl.keys[0].t).toBe(0);
		}
	});

	it('scenes produce static values and an all-day window for their effect', () => {
		const r = adaptPreset(findPreset('scene-tropical-lagoon')!, defaultConfig());
		expect(r.schedule.effects).toHaveLength(1);
		expect(r.schedule.effects[0].from).toBe(r.schedule.effects[0].to);
		expect(r.staticEffect.type).toBe('caustics');
		expect(r.static[0].c).toEqual(r.schedule.timelines[0].keys[0].c);
	});

	it('programs set static to the noon look', () => {
		const r = adaptPreset(findPreset('prog-reef-14k')!, defaultConfig());
		const white = r.static.find((s) => s.strip === 0)!;
		expect(white.i).toBeGreaterThan(0.5);
		expect(r.staticEffect.type).toBe('caustics');
	});
});

describe('applyEffectToSchedule / previewGradient', () => {
	it('appends a window and drops the oldest when full', () => {
		const s = adaptPreset(findPreset('prog-reef-14k')!, defaultConfig()).schedule;
		const fx = EFFECTS[0].effect;
		const one = applyEffectToSchedule(s, fx);
		expect(one.effects.length).toBe(s.effects.length + 1);
		expect(s.effects.length).toBe(2); // original untouched
		let full = s;
		for (let k = 0; k < MAX_EFFECT_WINDOWS + 3; k++) full = applyEffectToSchedule(full, fx);
		expect(full.effects.length).toBe(MAX_EFFECT_WINDOWS);
	});

	it('builds CSS gradients for every preset', () => {
		for (const p of BUILTIN_PRESETS) expect(previewGradient(p)).toMatch(/^linear-gradient\(90deg, .+\)$/);
	});
});

describe('presetToScene', () => {
	it('builds a device scene from every preset kind', () => {
		const cfg = defaultConfig();
		for (const p of BUILTIN_PRESETS) {
			const sc = presetToScene(p, cfg);
			expect(sc.name.length).toBeLessThanOrEqual(SCENE_NAME_MAX);
			expect(sc.strips.map((s) => s.strip)).toEqual([0, 1, 2, 3]);
			if (p.kind === 'effect') expect(sc.effect).toEqual(p.effect);
		}
		expect(presetToScene(findPreset('scene-tropical-lagoon')!, cfg).effect.type).toBe('caustics');
		expect(presetToScene(findPreset('scene-planted-lush')!, cfg).effect.type).toBe('none');
	});
});
