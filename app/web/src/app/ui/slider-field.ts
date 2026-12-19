import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';

let nextId = 0;

/**
 * Labeled range slider with a value readout.
 *
 *   <al-slider-field label="Intensity" [(value)]="i" />                      0..1 shown as %
 *   <al-slider-field label="Period" unit="s" [min]="1" [max]="600" [step]="1" [(value)]="p" />
 *
 * `unit`: '%' (default; value 0..1 shown as 0..100 %), or any suffix shown after the raw value.
 * `accent`: optional CSS color for the thumb / fill (e.g. channel color).
 */
@Component({
	selector: 'al-slider-field',
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<label class="sf" [for]="id">
			<span class="sf-label">{{ label() }}</span>
			<span class="sf-value mono">{{ display() }}</span>
		</label>
		<input
			type="range"
			[id]="id"
			[min]="min()"
			[max]="max()"
			[step]="step()"
			[value]="value()"
			[disabled]="disabled()"
			[style.--fill]="accent() || null"
			[attr.aria-valuetext]="display()"
			(input)="onInput($event)"
		/>
	`,
	styles: `
		:host {
			display: flex;
			flex-direction: column;
			gap: 2px;
			min-width: 0;
		}
		.sf {
			display: flex;
			justify-content: space-between;
			gap: 8px;
			font-size: 12px;
			color: var(--text-dim);
		}
		.sf-value {
			color: var(--text);
			font-size: 11px;
		}
	`,
})
export class SliderField {
	readonly label = input.required<string>();
	readonly value = model.required<number>();
	readonly min = input(0);
	readonly max = input(1);
	readonly step = input(0.01);
	readonly unit = input('%');
	readonly decimals = input(0);
	readonly accent = input('');
	readonly disabled = input(false);
	protected readonly id = `al-sf-${nextId++}`;

	protected readonly display = computed(() => {
		const v = this.value();
		const u = this.unit();
		if (u === '%') return `${(v * 100).toFixed(this.decimals())} %`;
		return `${v.toFixed(this.decimals())}${u ? ' ' + u : ''}`;
	});

	protected onInput(e: Event): void {
		this.value.set(+(e.target as HTMLInputElement).value);
	}
}
