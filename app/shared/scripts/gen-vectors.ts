/**
 * Generate engine test vectors from the reference engine (engine.ts).
 * The firmware native tests (firmware/test/test_vectors) replay them against the C++ port.
 * Run: npx tsx app/shared/scripts/gen-vectors.ts
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
	Engine, applyMod, computeOutputs, defaultConfig, defaultSchedule, effectMod, rand01, sampleTimeline,
	toChannels, windowWeight, hash32,
} from '../src/engine';
import type { EffectParams, EffectType, StripType } from '../src/protocol';

const here = dirname(fileURLToPath(import.meta.url));
const sched = defaultSchedule();
const cfg = defaultConfig();
const r4 = (x: number) => Math.round(x * 1e6) / 1e6;

const out: Record<string, unknown[]> = { hash: [], rand: [], sample: [], window: [], effect: [], apply: [], channels: [], outputs: [], engine: [] };

for (const x of [0, 1, 7, 61, 12345, 0xdeadbeef, 0xffffffff]) out.hash.push({ x, out: hash32(x) });
for (const [s, a, b] of [[1, 0, 0], [7, 3, 0], [3, 1000, 55], [42, 2000, 123456]]) out.rand.push({ seed: s, a, b, out: r4(rand01(s, a, b)) });

for (const tl of sched.timelines)
	for (const tod of [0, 1800, 23400, 25000, 27000, 30600, 43200, 61200, 68400, 72000, 75600, 80000, 86399])
		out.sample.push({ keys: tl.keys, tod, out: sampleTimeline(tl.keys, tod) });
const stepKeys = [{ t: 3600, c: { r: 1, g: 0, b: 0, w: 0, ww: 0 }, i: 1, ease: 'step' as const }, { t: 7200, c: { r: 0, g: 1, b: 0, w: 0, ww: 0.5 }, i: 0.5, ease: 'linear' as const }];
for (const tod of [0, 3600, 5000, 7200, 50000]) out.sample.push({ keys: stepKeys, tod, out: sampleTimeline(stepKeys, tod) });

for (const w of sched.effects) for (const tod of [0, 3600, 21600, 36000, 37800, 43200, 57600, 75600, 76000, 79000]) out.window.push({ win: w, tod, out: r4(windowWeight(w, tod)) });

const types: EffectType[] = ['none', 'shimmer', 'caustics', 'clouds', 'storm', 'breathe', 'hueDrift', 'twinkle'];
for (const type of types) {
	const e: EffectParams = { type, level: 0.8, hueVar: 0.6, speed: 1.3, outerPeriodS: 40, innerPeriodS: 2.5, outerDepth: 0.7, innerDepth: 0.9, seed: 11 };
	for (const t of [0, 0.37, 1.5, 12.25, 100.1, 3601.7, 86000.3])
		for (const strip of [0, 3]) {
			const m = effectMod(e, t, strip, 0.75);
			out.effect.push({ e, t, strip, L: 0.75, out: { bright: r4(m.bright), hue: r4(m.hue), white: r4(m.white) } });
		}
}
// storm: find instants with lightning so the flash path is covered
{
	const e: EffectParams = { type: 'storm', level: 1, hueVar: 0, speed: 1, outerPeriodS: 30, innerPeriodS: 1, outerDepth: 0.5, innerDepth: 1, seed: 5 };
	let found = 0;
	for (let t = 0; t < 400 && found < 6; t += 0.05) {
		const m = effectMod(e, t, 0, 1);
		if (m.white > 0.05) { out.effect.push({ e, t: r4(t), strip: 0, L: 1, out: { bright: r4(m.bright), hue: r4(m.hue), white: r4(m.white) } }); found++; t += 1; }
	}
}
const c0 = { r: 0.8, g: 0.4, b: 0.1, w: 0.3, ww: 0.2 };
for (const m of [{ bright: 1, hue: 0, white: 0 }, { bright: 0.6, hue: 0.1, white: 0 }, { bright: 1.3, hue: -0.25, white: 0.2 }, { bright: 0, hue: 0.5, white: 0.9 }])
	out.apply.push({ c: c0, m, out: applyMod(c0, m) });

for (const type of ['white', 'rgb', 'rgbw', 'rgbww'] as StripType[]) for (const c of [c0, { r: 0, g: 0, b: 1, w: 0, ww: 0 }, { r: 1, g: 1, b: 1, w: 1, ww: 1 }]) out.channels.push({ type, c, out: toChannels(type, c) });

const rendered = [c0, { r: 1, g: 1, b: 1, w: 1, ww: 0 }, { r: 0.2, g: 0.9, b: 0.4, w: 0.5, ww: 0 }, { r: 1, g: 1, b: 1, w: 1, ww: 0 }];
for (const [budget, temp, master] of [[0, null, 1], [40, null, 1], [0, 75, 0.8], [60, 80, 0.5]] as [number, number | null, number][]) {
	const c2 = { ...cfg, powerBudgetW: budget };
	const o = computeOutputs(c2, rendered, master, temp, 16);
	out.outputs.push({ cfg: c2, rendered, master, temp, channelCount: 16, out: { pwm: o.pwm, powerW: r4(o.powerW), limitScale: r4(o.limitScale) } });
}

// driver rev F: measured strip voltage per module (strips 2, 3 moved to module 1), color balance on / off
{
	const strips = cfg.strips.map((s, i) => (i >= 2 ? { ...s, channels: s.channels.map((c) => c + 16) } : s));
	const cases: [(number | null)[], boolean, number, number | null][] = [
		[[12, 12], true, 0, null],
		[[12.6, null], true, 0, null],
		[[13.4, 12.8], true, 0, null],
		[[13.4, 12.8], false, 0, null],
		[[11.6, 13.0], true, 50, null],
		[[null, 13.5], true, 0, 78],
		[[8.5, 9.5], true, 0, null],
	];
	for (const [moduleV, colorComp, budget, temp] of cases) {
		const c2 = { ...cfg, strips, powerBudgetW: budget, drive: { mode: 'manual' as const, setV: 13, maxV: 13.5, colorComp, iLimitA: 6 } };
		const o = computeOutputs(c2, rendered, 1, temp, 32, moduleV);
		out.outputs.push({ cfg: c2, rendered, master: 1, temp, channelCount: 32, moduleV, out: { pwm: o.pwm, powerW: r4(o.powerW), limitScale: r4(o.limitScale) } });
	}
}

// engine runs: schedule mode at 07:30 for 3 s with effects, static mode, power off fade, preview
function run(patch: object | null, startTod: number, frames: number) {
	const eng = new Engine(cfg, sched);
	const steps: object[] = [];
	let nowMs = 0, tSec = 1000;
	const doTick = (tod: number) => { eng.tick(tod, nowMs); steps.push({ tick: { tod, nowMs } }); };
	const doFrame = () => { nowMs += 20; tSec += 0.02; eng.frame(20, tSec); steps.push({ frame: { dtMs: 20, tSec: r4(tSec) } }); };
	doTick(startTod);
	for (let i = 0; i < 60; i++) doFrame();
	if (patch) { eng.patch(patch as never, nowMs); steps.push({ patch }); }
	for (let i = 0; i < frames; i++) { if (i % 50 === 0) doTick(startTod + Math.floor(nowMs / 1000)); doFrame(); }
	out.engine.push({ cfg, schedule: sched, steps, out: { rendered: eng.rendered.slice(0, 4), state: { mode: eng.state.mode, power: eng.state.power } } });
}
run(null, 27000, 150);
run({ static: [{ strip: 1, c: { r: 1, g: 0, b: 0.5, w: 0, ww: 0 }, i: 0.8 }] }, 43200, 100);
run({ static: [{ strip: 2, c: { r: 0, g: 0.3, b: 1, w: 0.2, ww: 0 }, i: 1 }], staticEffect: { type: 'shimmer', level: 0.7, hueVar: 0.3, speed: 1, outerPeriodS: 20, innerPeriodS: 2, outerDepth: 0.5, innerDepth: 0.5, seed: 9 } }, 43200, 120);
run({ power: false }, 43200, 40);
run({ preview: { tod: 18000, speed: 3600, timeoutS: 60 } }, 43200, 200);

writeFileSync(join(here, '..', 'test', 'vectors.json'), JSON.stringify(out));
console.log('vectors:', Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length])));
