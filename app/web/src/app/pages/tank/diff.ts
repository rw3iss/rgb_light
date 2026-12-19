import type { Schedule } from '../../core/shared';

export interface ScheduleDiff {
	changed: boolean;
	/** Per strip id: keys added / removed / changed. */
	strips: { strip: number; added: number; removed: number; changed: number }[];
	effectsBefore: number;
	effectsAfter: number;
	effectsChanged: boolean;
	renamed: boolean;
}

/** Summarize what a draft changes compared with the published schedule. */
export function diffSchedules(base: Schedule | null, next: Schedule): ScheduleDiff {
	const strips: ScheduleDiff['strips'] = [];
	const ids = new Set([...(base?.timelines ?? []).map((t) => t.strip), ...next.timelines.map((t) => t.strip)]);
	for (const id of [...ids].sort((a, b) => a - b)) {
		const a = base?.timelines.find((t) => t.strip === id)?.keys ?? [];
		const b = next.timelines.find((t) => t.strip === id)?.keys ?? [];
		const at = new Map(a.map((k) => [k.t, JSON.stringify(k)]));
		const bt = new Map(b.map((k) => [k.t, JSON.stringify(k)]));
		let added = 0;
		let removed = 0;
		let changed = 0;
		for (const [t, j] of bt) {
			if (!at.has(t)) added++;
			else if (at.get(t) !== j) changed++;
		}
		for (const t of at.keys()) if (!bt.has(t)) removed++;
		if (added || removed || changed) strips.push({ strip: id, added, removed, changed });
	}
	const effectsChanged = JSON.stringify(base?.effects ?? []) !== JSON.stringify(next.effects);
	const renamed = (base?.name ?? '') !== next.name;
	const other = base ? base.transitionMs !== next.transitionMs : true;
	return {
		changed: strips.length > 0 || effectsChanged || renamed || other,
		strips,
		effectsBefore: base?.effects.length ?? 0,
		effectsAfter: next.effects.length,
		effectsChanged,
		renamed,
	};
}
