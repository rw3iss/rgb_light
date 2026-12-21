import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import { fmtHour, nightWindowText, panelLedsConfig, validatePanelLeds } from '../../core/panel-leds';
import type { DeviceConfig, PanelLedConfig, PanelLedMode } from '../../core/shared';

interface Choice {
	id: PanelLedMode;
	label: string;
	help: string;
}

const MODES: Choice[] = [
	{ id: 'on', label: 'Always on (default)', help: 'The STATUS and NET lights always show the tank state.' },
	{ id: 'idle', label: 'Only after a button press', help: 'The lights come on when you press a panel button (and at start-up), then go dark after the set time.' },
	{ id: 'night', label: 'Dim at night', help: 'Always on, but dimmed between the set hours (tank local time). Full brightness while the tank clock is not set.' },
	{ id: 'off', label: 'Always off', help: 'The lights stay dark. Identify still blinks STATUS.' },
];

/** "Panel LEDs" section of the tank page: DeviceConfig.panelLeds (front-panel STATUS / NET indicator lights). */
@Component({
	selector: 'al-panel-led-settings',
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './panel-led-settings.html',
	styleUrl: './panel-led-settings.scss',
})
export class PanelLedSettings {
	/** Saved device config (panelLeds missing = PANEL_LED_DEFAULTS). */
	readonly config = input.required<DeviceConfig>();
	readonly busy = input(false);
	readonly save = output<PanelLedConfig>();

	protected readonly modes = MODES;
	protected readonly hours = Array.from({ length: 24 }, (_, h) => h);
	protected readonly fmtHour = fmtHour;
	protected readonly uid = Math.random().toString(36).slice(2, 8);

	protected readonly saved = computed(() => panelLedsConfig(this.config()));
	protected readonly draft = signal<PanelLedConfig | null>(null);
	protected readonly p = computed(() => this.draft() ?? this.saved());
	protected readonly errors = computed(() => validatePanelLeds(this.p()));
	protected readonly valid = computed(() => Object.keys(this.errors()).length === 0);
	protected readonly dirty = computed(() => this.draft() !== null && JSON.stringify(this.draft()) !== JSON.stringify(this.saved()));
	protected readonly window = computed(() => nightWindowText(this.p().nightFrom, this.p().nightTo));

	constructor() {
		// A new config from the device resets an unchanged draft.
		effect(() => {
			this.config();
			untracked(() => {
				if (!this.dirty()) this.draft.set(null);
			});
		});
	}

	set<K extends keyof PanelLedConfig>(key: K, value: PanelLedConfig[K]): void {
		this.draft.set({ ...this.p(), [key]: value });
	}

	num(ev: Event): number {
		const v = (ev.target as HTMLInputElement | HTMLSelectElement).value;
		return v === '' ? NaN : Number(v);
	}

	revert(): void {
		this.draft.set(null);
	}

	submit(): void {
		const d = this.draft();
		if (d && this.valid()) this.save.emit(d);
	}

	/** Called by the parent after a successful save. */
	savedOk(): void {
		this.draft.set(null);
	}
}
