import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { Router } from '@angular/router';
import { DeviceStore } from '../core/device-store.service';
import type { UserProgram } from '../core/models';
import { type DeviceConfig, defaultConfig } from '../core/shared';
import { previewGradient, scheduleGradient } from './adapt';
import { LibraryStore } from './library-store.service';
import type { Preset, PresetKind } from './presets';

type Tab = PresetKind | 'mine';

const TABS: { id: Tab; label: string }[] = [
	{ id: 'program', label: 'Programs' },
	{ id: 'scene', label: 'Scenes' },
	{ id: 'effect', label: 'Effects' },
	{ id: 'mine', label: 'My programs' },
];

const EFFECT_LABEL: Record<string, string> = {
	shimmer: 'Shimmer',
	caustics: 'Caustics',
	clouds: 'Clouds',
	storm: 'Storm',
	breathe: 'Breathe',
	hueDrift: 'Hue drift',
	twinkle: 'Twinkle',
};

/** Library: built-in presets (programs / scenes / effects) and the user's own programs. */
@Component({
	selector: 'app-library-page',
	templateUrl: './library-page.html',
	styleUrl: './library-page.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LibraryPage {
	private readonly lib = inject(LibraryStore);
	private readonly devices = inject(DeviceStore);
	private readonly router = inject(Router);

	protected readonly tabs = TABS;
	protected readonly tab = signal<Tab>('program');
	protected readonly query = signal('');
	protected readonly tag = signal('');
	protected readonly notice = signal('');
	protected readonly busyId = signal('');
	protected readonly renamingId = signal('');
	protected readonly renameText = signal('');

	protected readonly tanks = this.devices.devices;
	/** Tank that "Apply" / "Duplicate" target. Defaults to the first tank. */
	protected readonly targetId = linkedSignal(() => this.tanks()[0]?.id ?? '');
	protected readonly userPrograms = this.lib.userPrograms;

	private readonly gradients = new Map(this.lib.presets.map((p) => [p.id, previewGradient(p)]));
	protected readonly programGradients = computed(
		() => new Map(this.userPrograms().map((p) => [p.id, scheduleGradient(p.schedule, p.config)])),
	);

	protected readonly counts = computed(() => {
		const c: Record<Tab, number> = { program: 0, scene: 0, effect: 0, mine: this.userPrograms().length };
		for (const p of this.lib.presets) c[p.kind]++;
		return c;
	});

	protected readonly tags = computed(() => {
		const t = this.tab();
		if (t === 'mine') return [];
		return [...new Set(this.lib.presets.filter((p) => p.kind === t).flatMap((p) => p.tags))].sort();
	});

	protected readonly visiblePresets = computed(() => {
		const t = this.tab();
		const q = this.query().trim().toLowerCase();
		const tag = this.tag();
		if (t === 'mine') return [];
		return this.lib.presets.filter(
			(p) =>
				p.kind === t &&
				(!tag || p.tags.includes(tag)) &&
				(!q || `${p.name} ${p.description} ${p.tags.join(' ')}`.toLowerCase().includes(q)),
		);
	});

	protected readonly visiblePrograms = computed(() => {
		const q = this.query().trim().toLowerCase();
		return this.userPrograms().filter((p) => !q || `${p.name} ${p.description}`.toLowerCase().includes(q));
	});

	protected setTab(t: Tab): void {
		this.tab.set(t);
		this.tag.set('');
	}

	protected gradient(p: Preset): string {
		return this.gradients.get(p.id) ?? 'none';
	}

	protected effectLabel(p: Preset): string {
		return p.kind === 'effect' ? (EFFECT_LABEL[p.effect.type] ?? p.effect.type) : '';
	}

	protected stripSummary(p: UserProgram): string {
		return p.config.strips.map((s) => s.type.toUpperCase()).join(' · ');
	}

	protected apply(p: Preset): void {
		const id = this.targetId();
		if (id) void this.router.navigate(['/tank', id], { queryParams: { preset: p.id } });
	}

	protected applyProgram(p: UserProgram): void {
		const id = this.targetId();
		if (id) void this.router.navigate(['/tank', id], { queryParams: { program: p.id } });
	}

	protected edit(p: UserProgram): void {
		void this.router.navigate(['/program', p.id]);
	}

	protected async duplicate(p: Preset): Promise<void> {
		this.busyId.set(p.id);
		try {
			const prog = await this.lib.duplicateToMine(p, await this.targetConfig());
			this.flash(`"${prog.name}" added to My programs.`);
		} finally {
			this.busyId.set('');
		}
	}

	protected startRename(p: UserProgram): void {
		this.renamingId.set(p.id);
		this.renameText.set(p.name);
	}

	protected async commitRename(): Promise<void> {
		const id = this.renamingId();
		if (!id) return;
		this.renamingId.set('');
		await this.lib.renameProgram(id, this.renameText());
	}

	protected async remove(p: UserProgram): Promise<void> {
		if (!confirm(`Delete "${p.name}" from My programs?`)) return;
		await this.lib.deleteProgram(p.id);
		this.flash(`"${p.name}" deleted.`);
	}

	private async targetConfig(): Promise<DeviceConfig> {
		const id = this.targetId();
		if (!id) return defaultConfig();
		try {
			await this.devices.ensureDetails(id);
		} catch {
			/* fall back below */
		}
		return this.devices.device(id)?.config ?? defaultConfig();
	}

	private flash(msg: string): void {
		this.notice.set(msg);
		setTimeout(() => this.notice() === msg && this.notice.set(''), 4000);
	}
}
