import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { EffectParams, EffectType, EffectWindow, StripConfig } from '../core/shared';
import { SliderField } from '../ui/slider-field';
import { formatTod, parseTod, type WindowPatch } from './keyframe-ops';

export const EFFECT_TYPES: { type: EffectType; label: string }[] = [
	{ type: 'shimmer', label: 'Shimmer' },
	{ type: 'caustics', label: 'Caustics' },
	{ type: 'clouds', label: 'Clouds' },
	{ type: 'storm', label: 'Storm' },
	{ type: 'breathe', label: 'Breathe' },
	{ type: 'hueDrift', label: 'Hue drift' },
	{ type: 'twinkle', label: 'Twinkle' },
	{ type: 'none', label: 'None' },
];

/** Inspector for one effect window (time range, fade, strips, effect parameters). */
@Component({
	selector: 'al-window-inspector',
	imports: [SliderField],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<div class="panel-title">
			Effect window
			<span class="spacer"></span>
			<button type="button" class="btn small danger" (click)="remove.emit()">Delete</button>
		</div>
		<div class="wi-grid">
			<label class="field">
				Effect
				<select (change)="fx({ type: sel($event) })">
					@for (t of types; track t.type) {
						<option [value]="t.type" [selected]="win().effect.type === t.type">{{ t.label }}</option>
					}
				</select>
			</label>
			<label class="field">
				From
				<input type="time" step="60" [value]="from()" (change)="time('from', $event)" />
			</label>
			<label class="field">
				To
				<input type="time" step="60" [value]="to()" (change)="time('to', $event)" />
			</label>
		</div>
		<div class="wi-sliders">
			<al-slider-field label="Level" [value]="e().level" (valueChange)="fx({ level: $event })" />
			<al-slider-field label="Hue variation" [value]="e().hueVar" (valueChange)="fx({ hueVar: $event })" />
			<label class="field wi-speed">
				<span class="row">Speed <span class="spacer"></span><span class="mono">{{ e().speed.toFixed(2) }}×</span></span>
				<input
					type="range"
					min="-1"
					max="1"
					step="0.01"
					aria-label="Speed"
					[attr.aria-valuetext]="e().speed.toFixed(2) + ' times'"
					[value]="log(e().speed)"
					(input)="fx({ speed: speed($event) })"
				/>
			</label>
			<al-slider-field label="Fade in/out" unit="min" [min]="0" [max]="120" [step]="1" [value]="win().fadeS / 60" (valueChange)="patch.emit({ fadeS: $event * 60 })" />
			<al-slider-field label="Outer period" unit="s" [min]="1" [max]="600" [step]="1" [value]="e().outerPeriodS" (valueChange)="fx({ outerPeriodS: $event })" />
			<al-slider-field label="Outer depth" [value]="e().outerDepth" (valueChange)="fx({ outerDepth: $event })" />
			<al-slider-field label="Inner period" unit="s" [min]="0.1" [max]="30" [step]="0.1" [decimals]="1" [value]="e().innerPeriodS" (valueChange)="fx({ innerPeriodS: $event })" />
			<al-slider-field label="Inner depth" [value]="e().innerDepth" (valueChange)="fx({ innerDepth: $event })" />
		</div>
		<div class="row">
			<label class="field">
				Seed
				<input type="number" min="0" max="65535" step="1" [value]="e().seed" (change)="fx({ seed: num($event) })" />
			</label>
			<button type="button" class="btn small wi-dice" (click)="fx({ seed: randomSeed() })" title="Random seed" aria-label="Random seed">🎲</button>
		</div>
		<fieldset class="wi-strips">
			<legend>Strips <span class="faint">(none checked = all)</span></legend>
			@for (s of strips(); track s.id) {
				<label class="row">
					<input type="checkbox" [checked]="win().strips.includes(s.id)" (change)="toggleStrip(s.id, $event)" />
					{{ s.name }}
				</label>
			}
		</fieldset>
	`,
	styles: `
		:host {
			display: flex;
			flex-direction: column;
			gap: 12px;
		}
		.panel-title {
			margin: 0;
		}
		.wi-grid {
			display: grid;
			grid-template-columns: 1.3fr 1fr 1fr;
			gap: 8px;
		}
		.wi-sliders {
			display: grid;
			grid-template-columns: 1fr 1fr;
			gap: 6px 14px;
		}
		.wi-speed span {
			color: var(--text-dim);
		}
		.wi-dice {
			align-self: flex-end;
		}
		.wi-strips {
			border: 1px solid var(--border);
			border-radius: var(--radius-sm);
			display: flex;
			flex-wrap: wrap;
			gap: 4px 14px;
			font-size: 12px;
			legend {
				color: var(--text-dim);
				padding: 0 4px;
			}
		}
	`,
})
export class WindowInspector {
	readonly win = input.required<EffectWindow>();
	readonly strips = input.required<StripConfig[]>();
	readonly patch = output<WindowPatch>();
	readonly remove = output<void>();
	protected readonly types = EFFECT_TYPES;
	protected readonly e = computed(() => this.win().effect);
	protected readonly from = computed(() => formatTod(this.win().from));
	protected readonly to = computed(() => formatTod(this.win().to));

	protected fx(p: Partial<EffectParams>): void {
		this.patch.emit({ effect: p });
	}
	protected sel(e: Event): EffectType {
		return (e.target as HTMLSelectElement).value as EffectType;
	}
	protected num(e: Event): number {
		return Math.max(0, Math.round(+(e.target as HTMLInputElement).value || 0));
	}
	protected log(v: number): number {
		return Math.log10(Math.max(0.1, v));
	}
	protected speed(e: Event): number {
		return Math.round(Math.pow(10, +(e.target as HTMLInputElement).value) * 100) / 100;
	}
	protected randomSeed(): number {
		return Math.floor(Math.random() * 65536);
	}
	protected time(edge: 'from' | 'to', e: Event): void {
		const t = parseTod((e.target as HTMLInputElement).value);
		if (t !== null) this.patch.emit({ [edge]: t });
	}
	protected toggleStrip(id: number, e: Event): void {
		const on = (e.target as HTMLInputElement).checked;
		const cur = this.win().strips.filter((x) => x !== id);
		this.patch.emit({ strips: on ? [...cur, id] : cur });
	}
}
