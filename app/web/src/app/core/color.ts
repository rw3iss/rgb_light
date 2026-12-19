import type { Color, StripType } from './shared';
import { clamp01, toChannels } from './shared';

/** Display tint of the cool white (W) channel, linear RGB. */
export const W_TINT: readonly [number, number, number] = [0.92, 0.96, 1.0];
/** Display tint of the warm white (WW) channel, linear RGB. */
export const WW_TINT: readonly [number, number, number] = [1.0, 0.72, 0.42];

/**
 * What a strip of `type` physically emits for a logical color, as linear RGB 0..1+
 * (may exceed 1 when RGB and white add up; callers clamp or tone-map).
 * Goes through the engine's toChannels() so the preview matches the hardware.
 */
export function emittedRgb(type: StripType, c: Color): [number, number, number] {
	const ch = toChannels(type, c);
	switch (type) {
		case 'white':
			return [ch[0] * W_TINT[0], ch[0] * W_TINT[1], ch[0] * W_TINT[2]];
		case 'rgb':
			return [ch[0], ch[1], ch[2]];
		case 'rgbw':
			return [ch[0] + ch[3] * W_TINT[0], ch[1] + ch[3] * W_TINT[1], ch[2] + ch[3] * W_TINT[2]];
		case 'rgbww':
			return [
				ch[0] + ch[3] * W_TINT[0] + ch[4] * WW_TINT[0],
				ch[1] + ch[3] * W_TINT[1] + ch[4] * WW_TINT[1],
				ch[2] + ch[3] * W_TINT[2] + ch[4] * WW_TINT[2],
			];
	}
}

/** Linear 0..1 -> sRGB-encoded 0..1. */
export function linearToSrgb(v: number): number {
	v = clamp01(v);
	return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
}

/** sRGB-encoded 0..1 -> linear 0..1. */
export function srgbToLinear(v: number): number {
	v = clamp01(v);
	return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

/** CSS color string for a strip's emitted light (soft-clipped so bright mixes stay readable). */
export function cssColor(type: StripType, c: Color): string {
	const [r, g, b] = emittedRgb(type, c);
	const m = Math.max(1, r, g, b);
	const to8 = (v: number) => Math.round(linearToSrgb(v / m) * 255);
	return `rgb(${to8(r)}, ${to8(g)}, ${to8(b)})`;
}

/** Logical color -> #rrggbb of its RGB part only (for <input type=color>). */
export function rgbToHex(c: Color): string {
	const h = (v: number) => Math.round(linearToSrgb(v) * 255).toString(16).padStart(2, '0');
	return `#${h(c.r)}${h(c.g)}${h(c.b)}`;
}

/** #rrggbb -> linear r,g,b (keeps the given w / ww). */
export function hexToRgb(hex: string, keep: Color): Color {
	const n = parseInt(hex.replace('#', ''), 16);
	return {
		r: srgbToLinear(((n >> 16) & 255) / 255),
		g: srgbToLinear(((n >> 8) & 255) / 255),
		b: srgbToLinear((n & 255) / 255),
		w: keep.w,
		ww: keep.ww ?? 0,
	};
}

/** Round all channels to 4 decimals (wire format). */
export function roundColor(c: Color): Color {
	const r4 = (v: number) => Math.round(v * 1e4) / 1e4;
	return { r: r4(c.r), g: r4(c.g), b: r4(c.b), w: r4(c.w), ww: r4(c.ww ?? 0) };
}
