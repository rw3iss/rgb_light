import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { Color, Ease, Keyframe, StripType } from '../core/shared';
import { ColorEditor } from '../ui/color-editor';
import { SliderField } from '../ui/slider-field';
import { formatTod, parseTod, type KeyPatch } from './keyframe-ops';

/** Inspector for one selected keyframe (time, color, intensity, ease). */
@Component({
	selector: 'al-key-inspector',
	imports: [ColorEditor, SliderField],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<div class="panel-title">
			Keyframe <span class="chip">{{ stripName() }}</span>
			<span class="spacer"></span>
			<button type="button" class="btn small danger" (click)="remove.emit()" [disabled]="!canRemove()">Delete</button>
		</div>
		<div class="ki-row">
			<label class="field">
				Time
				<input type="time" step="60" [value]="time()" (change)="onTime($event)" />
			</label>
			<label class="field">
				Ease to next
				<select (change)="onEase($event)">
					@for (e of eases; track e) {
						<option [value]="e" [selected]="(key().ease ?? 'smooth') === e">{{ e }}</option>
					}
				</select>
			</label>
		</div>
		<al-slider-field label="Intensity" [value]="key().i" (valueChange)="patch.emit({ i: $event })" />
		<al-color-editor [color]="key().c" (colorChange)="onColor($event)" [stripType]="stripType()" />
		<button type="button" class="btn small" (click)="copyAll.emit()" title="Set this color and intensity on every strip at this time">
			Copy to all strips at {{ time() }}
		</button>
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
		.ki-row {
			display: grid;
			grid-template-columns: 1fr 1fr;
			gap: 10px;
		}
	`,
})
export class KeyInspector {
	readonly key = input.required<Keyframe>();
	readonly stripType = input.required<StripType>();
	readonly stripName = input('');
	readonly canRemove = input(true);
	readonly patch = output<KeyPatch>();
	readonly remove = output<void>();
	readonly copyAll = output<void>();
	protected readonly eases: Ease[] = ['smooth', 'linear', 'step'];
	protected readonly time = computed(() => formatTod(this.key().t));

	protected onTime(e: Event): void {
		const t = parseTod((e.target as HTMLInputElement).value);
		if (t !== null) this.patch.emit({ t });
	}
	protected onEase(e: Event): void {
		this.patch.emit({ ease: (e.target as HTMLSelectElement).value as Ease });
	}
	protected onColor(c: Color): void {
		this.patch.emit({ c });
	}
}
