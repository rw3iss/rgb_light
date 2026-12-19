import type { DeviceConfig, StripConfig } from './shared';

/** Physical front→back position (0 = viewer side). Falls back to the strip id. */
export function positionOf(s: StripConfig): number {
	return s.position ?? s.id;
}

/** Strips sorted front → back (stable: ties keep id order). */
export function byPosition<T extends StripConfig>(strips: readonly T[]): T[] {
	return [...strips].sort((a, b) => positionOf(a) - positionOf(b) || a.id - b.id);
}

/** New config with `position` rewritten 0..n-1 following `ids` (front → back). Unlisted strips go to the back in their current order. */
export function applyOrder(cfg: DeviceConfig, ids: readonly number[]): DeviceConfig {
	const rest = byPosition(cfg.strips)
		.map((s) => s.id)
		.filter((id) => !ids.includes(id));
	const order = [...ids.filter((id) => cfg.strips.some((s) => s.id === id)), ...rest];
	return { ...cfg, strips: cfg.strips.map((s) => ({ ...s, position: order.indexOf(s.id) })) };
}

/** Move one strip up (-1, toward the front) or down (+1) in the front→back order. Returns the new id order. */
export function moveInOrder(cfg: DeviceConfig, id: number, delta: number): number[] {
	const ids = byPosition(cfg.strips).map((s) => s.id);
	const i = ids.indexOf(id);
	const j = Math.max(0, Math.min(ids.length - 1, i + delta));
	if (i < 0 || i === j) return ids;
	ids.splice(i, 1);
	ids.splice(j, 0, id);
	return ids;
}

/** Connector letter (A..D) of the driver module a strip is wired to, from its first channel. */
export function connectorOf(s: StripConfig): string {
	const ch = s.channels[0];
	if (ch === undefined) return '?';
	return 'ABCD'[Math.floor((ch % 16) / 4)];
}

/** "Conn B" (+ module number when the panel has more than one driver module). */
export function connectorLabel(s: StripConfig): string {
	const ch = s.channels[0];
	if (ch === undefined) return 'No conn';
	const mod = Math.floor(ch / 16);
	return `Conn ${connectorOf(s)}${mod > 0 ? ` (M${mod + 1})` : ''}`;
}
