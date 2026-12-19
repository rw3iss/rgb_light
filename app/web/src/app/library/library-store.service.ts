import { Injectable, effect, inject, signal, untracked } from '@angular/core';
import type { ColorSet, UserProgram } from '../core/models';
import { PersistenceService } from '../core/persistence.service';
import type { DeviceConfig, Schedule } from '../core/shared';
import { adaptPreset, applyEffectToSchedule } from './adapt';
import { BUILTIN_PRESETS, type Preset, findPreset } from './presets';
import { COLOR_SET_NAME_MAX, sameName } from './color-sets';

/** Fallback base program when an effect preset is duplicated into "My programs". */
const EFFECT_BASE_PROGRAM = 'prog-reef-14k';

function newId(): string {
	return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Built-in presets + the user's own programs ("My programs", IndexedDB collection 'programs')
 * and color sets (collection 'colorSets'). Both sync to the server through PersistenceService.
 */
@Injectable({ providedIn: 'root' })
export class LibraryStore {
	private readonly db = inject(PersistenceService);

	readonly presets: readonly Preset[] = BUILTIN_PRESETS;
	readonly userPrograms = signal<UserProgram[]>([]);
	/** Saved color sets, sorted by name. */
	readonly colorSets = signal<ColorSet[]>([]);
	readonly loaded = signal(false);

	constructor() {
		effect(() => {
			this.db.revision();
			untracked(() => void this.reload());
		});
	}

	async reload(): Promise<void> {
		const recs = await this.db.list<UserProgram>('programs');
		this.userPrograms.set(recs.map((r) => r.value).sort((a, b) => b.createdAt - a.createdAt));
		const sets = await this.db.list<ColorSet>('colorSets');
		this.colorSets.set(sortSets(sets.map((r) => r.value)));
		this.loaded.set(true);
	}

	getPreset(id: string): Preset | undefined {
		return findPreset(id);
	}

	async getProgram(id: string): Promise<UserProgram | undefined> {
		return this.userPrograms().find((p) => p.id === id) ?? (await this.db.get<UserProgram>('programs', id));
	}

	/** Copy a built-in preset into "My programs", adapted to `config`. Returns the new program. */
	async duplicateToMine(preset: Preset, config: DeviceConfig): Promise<UserProgram> {
		let schedule: Schedule;
		if (preset.kind === 'effect') {
			const base = adaptPreset(findPreset(EFFECT_BASE_PROGRAM)!, config).schedule;
			schedule = applyEffectToSchedule(base, preset.effect);
		} else schedule = adaptPreset(preset, config).schedule;
		const name = this.uniqueName(preset.name);
		const program: UserProgram = {
			id: newId(),
			name,
			description: preset.description,
			fromPreset: preset.id,
			schedule: { ...schedule, name },
			config: structuredClone(config),
			createdAt: Date.now(),
		};
		await this.saveProgram(program);
		return program;
	}

	async saveProgram(p: UserProgram): Promise<void> {
		this.userPrograms.update((list) => [p, ...list.filter((x) => x.id !== p.id)]);
		await this.db.put('programs', p.id, p);
	}

	async renameProgram(id: string, name: string): Promise<void> {
		const p = await this.getProgram(id);
		const trimmed = name.trim();
		if (!p || !trimmed) return;
		await this.saveProgram({ ...p, name: trimmed, schedule: { ...p.schedule, name: trimmed } });
	}

	async deleteProgram(id: string): Promise<void> {
		this.userPrograms.update((list) => list.filter((x) => x.id !== id));
		await this.db.delete('programs', id);
	}

	// ------------------------------------------------------------ color sets
	colorSet(id: string): ColorSet | undefined {
		return this.colorSets().find((x) => x.id === id);
	}

	/** Existing set with this name (trimmed, case-insensitive). */
	colorSetByName(name: string): ColorSet | undefined {
		return this.colorSets().find((x) => sameName(x.name, name));
	}

	/** Insert or replace (by id). A set with the same name but another id is removed (replace by name). */
	async saveColorSet(set: ColorSet): Promise<void> {
		const dup = this.colorSets().filter((x) => x.id !== set.id && sameName(x.name, set.name));
		this.colorSets.update((list) => sortSets([set, ...list.filter((x) => x.id !== set.id && !dup.includes(x))]));
		await this.db.put('colorSets', set.id, set);
		for (const d of dup) await this.db.delete('colorSets', d.id);
	}

	async renameColorSet(id: string, name: string): Promise<void> {
		const cur = this.colorSet(id);
		const trimmed = name.trim().slice(0, COLOR_SET_NAME_MAX);
		if (!cur || !trimmed) return;
		await this.saveColorSet({ ...cur, name: trimmed, updatedAt: Date.now() });
	}

	async deleteColorSet(id: string): Promise<void> {
		this.colorSets.update((list) => list.filter((x) => x.id !== id));
		await this.db.delete('colorSets', id);
	}

	private uniqueName(base: string): string {
		const names = new Set(this.userPrograms().map((p) => p.name));
		if (!names.has(base)) return base;
		let n = 2;
		while (names.has(`${base} (${n})`)) n++;
		return `${base} (${n})`;
	}
}

function sortSets(list: ColorSet[]): ColorSet[] {
	return [...list].sort((a, b) => a.name.localeCompare(b.name));
}
