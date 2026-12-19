import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { DeviceStore } from '../../core/device-store.service';
import type { DeviceView } from '../../core/models';
import { type Color, type DeviceConfig, EFFECT_NONE, type EffectParams, type EffectType, type Mode, type StripConfig } from '../../core/shared';
import { byPosition, connectorLabel } from '../../core/strip-order';
import { Throttler, currentStatic, staticChangePatch, staticModePatch } from '../../core/static-patch';
import { ColorEditor } from '../../ui/color-editor';
import { SliderField } from '../../ui/slider-field';
import { EFFECT_TYPES } from '../../editor/window-inspector';
import { LibraryStore } from '../../library/library-store.service';
import { COLOR_SET_NAME_MAX, captureColorSet, colorSetPatch } from '../../library/color-sets';
import { ConfirmService } from '../../ui/confirm-dialog';

/** Power / mode / master / effects / static colors / static effect for one tank. */
@Component({
	selector: 'al-live-controls',
	imports: [ColorEditor, SliderField],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './live-controls.html',
	styleUrl: './live-controls.scss',
})
export class LiveControls {
	private readonly store = inject(DeviceStore);
	private readonly library = inject(LibraryStore);
	private readonly confirm = inject(ConfirmService);
	readonly device = input.required<DeviceView>();
	readonly config = input.required<DeviceConfig>();

	protected readonly modes: { id: Mode; label: string }[] = [
		{ id: 'schedule', label: 'Schedule' },
		{ id: 'static', label: 'Static' },
		{ id: 'off', label: 'Off' },
	];
	protected readonly effectTypes = EFFECT_TYPES;
	protected readonly conn = connectorLabel;
	protected readonly st = computed(() => this.device().state);
	protected readonly strips = computed(() => byPosition(this.config().strips.filter((s) => s.enabled)));
	protected readonly scenes = computed(() => this.device().scenes ?? []);
	protected readonly openStrip = signal<number | null>(null);

	/** Emitted on every user change (the page leaves local preview so the result is visible). */
	readonly changed = output<void>();
	private readonly throttler = new Throttler(100);

	private throttle(key: string, fn: () => void): void {
		this.throttler.run(key, fn);
	}

	private patch(p: Parameters<DeviceStore['patchState']>[1]): void {
		this.changed.emit();
		void this.store.patchState(this.device().id, p).catch(() => undefined);
	}

	setPower(on: boolean): void {
		this.patch({ power: on });
	}
	setMode(m: Mode): void {
		this.patch(m === 'static' ? staticModePatch(this.st() ?? null, this.strips()) : { mode: m });
	}
	setMaster(v: number): void {
		this.throttle('master', () => this.patch({ master: v }));
	}
	setEffects(on: boolean): void {
		this.patch({ effectsEnabled: on });
	}
	setEffectsLevel(v: number): void {
		this.throttle('fxl', () => this.patch({ effectsLevel: v }));
	}

	/** Static color for a strip as shown in the controls. */
	staticOf(s: StripConfig): { c: Color; i: number } {
		return currentStatic(this.st() ?? null, s);
	}

	setStaticColor(s: StripConfig, c: Color): void {
		this.selectedSet.set('');
		this.throttle('s' + s.id, () => {
			const cur = this.staticOf(s);
			// picking a color on a dark strip should light it
			const i = cur.i > 0 ? cur.i : 1;
			this.patch(staticChangePatch(this.st() ?? null, this.strips(), { strip: s.id, c, i }));
		});
	}
	setStaticIntensity(s: StripConfig, i: number): void {
		this.selectedSet.set('');
		this.throttle('s' + s.id, () => {
			const c = this.staticOf(s).c;
			this.patch(staticChangePatch(this.st() ?? null, this.strips(), { strip: s.id, c, i }));
		});
	}

	staticEffect(): EffectParams {
		return this.st()?.staticEffect ?? EFFECT_NONE;
	}
	setStaticEffect(patch: Partial<EffectParams>): void {
		const base = this.staticEffect();
		const next = { ...base, ...patch };
		if (patch.type && patch.type !== 'none' && base.level === 0) next.level = 0.5;
		this.throttle('sfx', () => this.patch({ staticEffect: next }));
	}
	onEffectType(ev: Event): void {
		this.setStaticEffect({ type: (ev.target as HTMLSelectElement).value as EffectType });
	}

	// ------------------------------------------------------------ color sets
	protected readonly colorSets = this.library.colorSets;
	protected readonly nameMax = COLOR_SET_NAME_MAX;
	/** Set last chosen in the menu ('' = none). */
	protected readonly selectedSet = signal('');
	protected readonly setName = signal('');
	protected readonly setNotice = signal('');

	/** Menu choice: show the set on every enabled strip at once. */
	applyColorSet(id: string): void {
		this.selectedSet.set(id);
		const set = this.library.colorSet(id);
		if (!set) return;
		this.setName.set(set.name);
		this.patch(colorSetPatch(set, this.config()));
		this.flashSet(`Applied "${set.name}".`);
	}

	/** Store the current colors + intensities (and the static effect in static mode) under setName. */
	async saveColorSet(): Promise<void> {
		const name = this.setName().trim();
		if (!name) return;
		const existing = this.library.colorSetByName(name);
		if (existing) {
			const ok = await this.confirm.ask({
				title: 'Replace color set?',
				message: `A color set named "${existing.name}" already exists. Replace it with the current colors?`,
				confirmLabel: 'Replace',
				danger: true,
			});
			if (!ok) return;
		}
		const set = captureColorSet(name, this.st() ?? null, this.config(), existing?.id, existing?.createdAt);
		await this.library.saveColorSet(set);
		this.selectedSet.set(set.id);
		this.flashSet(`Saved "${set.name}".`);
	}

	private flashSet(msg: string): void {
		this.setNotice.set(msg);
		setTimeout(() => this.setNotice() === msg && this.setNotice.set(''), 3000);
	}

	identify(): void {
		void this.store.identify(this.device().id).catch(() => undefined);
	}
}
