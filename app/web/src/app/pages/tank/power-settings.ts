import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal, untracked } from '@angular/core';
import { adapterText, anyRegulated, driveConfig, drivers, fmt, fmtPct, isExpert, powerStatusText, validateDrive } from '../../core/drive';
import type { DeviceView } from '../../core/models';
import { DRIVE_ABS_MAX_V, DRIVE_NOMINAL_V, DRIVE_SAFE_MAX_V, type DeviceConfig, type DriveConfig, type DriveMode } from '../../core/shared';
import { SliderField } from '../../ui/slider-field';

interface Choice {
	id: DriveMode;
	label: string;
	help: string;
}

const MODES: Choice[] = [
	{ id: 'auto', label: 'Automatic (default)', help: 'The strips get 12.0 V with a 12 V or a 15 V adapter. The tank measures the input voltage (see the driver readings).' },
	{ id: 'manual', label: 'Manual voltage', help: 'Set the strip voltage with the slider. A higher voltage gives more light (and more heat). The tank changes the voltage slowly, 0.1 V at a time.' },
];

/**
 * "Strip power" section of the Hardware tab: DeviceConfig.drive and the per-driver power readings
 * (ModuleInfo.kind / power, driver rev F). Rev E (fixed supply) drivers show greyed controls.
 */
@Component({
	selector: 'al-power-settings',
	changeDetection: ChangeDetectionStrategy.OnPush,
	imports: [SliderField],
	templateUrl: './power-settings.html',
	styleUrl: './power-settings.scss',
})
export class PowerSettings {
	readonly device = input<DeviceView | null>(null);
	/** Saved device config (drive missing = DRIVE_DEFAULTS). */
	readonly config = input.required<DeviceConfig>();
	readonly busy = input(false);
	readonly save = output<DriveConfig>();

	protected readonly modes = MODES;
	protected readonly uid = Math.random().toString(36).slice(2, 8);
	protected readonly NOMINAL = DRIVE_NOMINAL_V;
	protected readonly SAFE_MAX = DRIVE_SAFE_MAX_V;
	protected readonly ABS_MAX = DRIVE_ABS_MAX_V;
	protected readonly fmt = fmt;
	protected readonly fmtPct = fmtPct;
	protected readonly adapterText = adapterText;
	protected readonly statusText = powerStatusText;

	protected readonly drivers = computed(() => drivers(this.device()?.state?.modules ?? this.device()?.info?.modules));
	protected readonly regulated = computed(() => anyRegulated(this.device()?.state?.modules ?? this.device()?.info?.modules));
	protected readonly saved = computed(() => driveConfig(this.config()));
	protected readonly draft = signal<DriveConfig | null>(null);
	protected readonly d = computed(() => this.draft() ?? this.saved());
	protected readonly errors = computed(() => validateDrive(this.d()));
	protected readonly valid = computed(() => Object.keys(this.errors()).length === 0);
	protected readonly dirty = computed(() => this.draft() !== null && JSON.stringify(this.draft()) !== JSON.stringify(this.saved()));
	protected readonly expert = computed(() => isExpert(this.d()));
	protected readonly highV = computed(() => this.d().mode === 'manual' && this.d().setV > DRIVE_SAFE_MAX_V + 1e-9);

	constructor() {
		// A new config from the device resets an unchanged draft.
		effect(() => {
			this.config();
			untracked(() => {
				if (!this.dirty()) this.draft.set(null);
			});
		});
	}

	set<K extends keyof DriveConfig>(key: K, value: DriveConfig[K]): void {
		this.draft.set({ ...this.d(), [key]: value });
	}

	setVolts(v: number): void {
		this.set('setV', Math.round(v * 10) / 10);
	}

	/** Expert range on: max 13.5 V. Off: max 13.0 V (a higher setpoint comes down to 13.0 V). */
	setExpert(on: boolean): void {
		const maxV = on ? DRIVE_ABS_MAX_V : DRIVE_SAFE_MAX_V;
		const d = this.d();
		this.draft.set({ ...d, maxV, setV: Math.min(d.setV, maxV) });
	}

	num(ev: Event): number {
		const v = (ev.target as HTMLInputElement).value;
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
