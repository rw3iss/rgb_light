import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { ClockService } from '../core/clock.service';
import { DeviceStore } from '../core/device-store.service';
import type { DeviceView } from '../core/models';
import { radioActions, radioChips } from '../core/radio';
import type { RadioRequest } from '../core/shared';

/**
 * Radio status chips (Asleep · Bluetooth / Wi-Fi / Hotspot / Shared-net host / BLE seen, with the
 * sleep countdown) and the Wake / Open hotspot / Sleep now actions for one tank.
 */
@Component({
	selector: 'al-radio-status',
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<div class="row wrap">
			@for (c of chips(); track $index) {
				<span [class]="'chip r-' + c.tone" [title]="c.title">{{ c.text }}</span>
			}
			@if (showActions()) {
				@let a = actions();
				@if (a.wake) {
					<button class="btn small" [class.primary]="device().asleep" type="button" [disabled]="!!busy()" (click)="run('wake')" title="Turn Wi-Fi on for the awake window">
						{{ busy() === 'wake' ? 'Waking…' : 'Wake' }}
					</button>
				}
				@if (a.hotspot && !compact()) {
					<button class="btn small ghost" type="button" [disabled]="!!busy()" (click)="run('hotspot')" title="Open the tank's own Wi-Fi network (AquaLight-…) for the awake window">
						{{ busy() === 'hotspot' ? 'Opening…' : 'Open hotspot' }}
					</button>
				}
				@if (a.sleep) {
					<button class="btn small ghost" type="button" [disabled]="!!busy()" (click)="run('sleep')" title="Go back to the quiet radio mode now">
						{{ busy() === 'sleep' ? 'Sleeping…' : 'Sleep now' }}
					</button>
				}
			}
		</div>
		@if (error(); as e) {
			<p class="err warn-text" role="alert">{{ e }}</p>
		}
	`,
	styles: `
		:host {
			display: flex;
			flex-direction: column;
			gap: 4px;
			min-width: 0;
		}
		.wrap {
			flex-wrap: wrap;
			gap: 6px;
		}
		.r-asleep {
			color: var(--text-dim);
			border-style: dashed;
		}
		.r-ble {
			color: var(--accent-2);
			border-color: color-mix(in srgb, var(--accent-2) 40%, transparent);
		}
		.r-wifi {
			color: var(--ok);
			border-color: color-mix(in srgb, var(--ok) 40%, transparent);
		}
		.r-hotspot {
			color: var(--warn);
			border-color: color-mix(in srgb, var(--warn) 40%, transparent);
		}
		.r-off,
		.r-muted {
			color: var(--text-faint);
		}
		.err {
			margin: 0;
			font-size: 12px;
		}
	`,
})
export class RadioStatusBar {
	private readonly store = inject(DeviceStore);
	private readonly clock = inject(ClockService);
	readonly device = input.required<DeviceView>();
	/** Show the action buttons. */
	readonly showActions = input(true);
	/** Card layout: no "Open hotspot" button. */
	readonly compact = input(false);
	/** Emitted after a successful wake / hotspot request. */
	readonly woke = output<void>();

	protected readonly chips = computed(() => radioChips(this.device(), this.clock.now()));
	protected readonly actions = computed(() => radioActions(this.device()));
	protected readonly busy = signal<RadioRequest['op'] | null>(null);
	protected readonly error = signal<string | null>(null);
	private errTimer: ReturnType<typeof setTimeout> | null = null;

	async run(op: RadioRequest['op']): Promise<void> {
		this.busy.set(op);
		this.error.set(null);
		try {
			const res = await this.store.radio(this.device().id, { op });
			if (!res.ok) this.showError(op === 'sleep' ? 'The tank did not go to sleep.' : 'The tank did not wake up. Try again, or use the panel (POWER + MODE 3 s).');
			else if (op !== 'sleep') this.woke.emit();
		} catch (e) {
			this.showError(e instanceof Error ? e.message : String(e));
		} finally {
			this.busy.set(null);
		}
	}

	private showError(msg: string): void {
		this.error.set(msg);
		if (this.errTimer) clearTimeout(this.errTimer);
		this.errTimer = setTimeout(() => this.error.set(null), 10000);
	}
}
