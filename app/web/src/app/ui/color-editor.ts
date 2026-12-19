import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { cssColor, hexToRgb, rgbToHex, roundColor } from '../core/color';
import { STRIP_CHANNELS, type ChannelKey, type Color, type StripType } from '../core/shared';
import { SliderField } from './slider-field';

interface Swatch {
	name: string;
	c: Color;
}

/** Quick picks tuned for aquariums (logical colors, linear 0..1). */
export const COLOR_SWATCHES: Swatch[] = [
	{ name: 'Actinic blue', c: { r: 0.12, g: 0, b: 1, w: 0, ww: 0 } },
	{ name: 'Royal blue', c: { r: 0, g: 0.08, b: 1, w: 0.1, ww: 0 } },
	{ name: 'Cyan', c: { r: 0, g: 0.75, b: 1, w: 0, ww: 0 } },
	{ name: 'Daylight', c: { r: 0.55, g: 0.7, b: 1, w: 1, ww: 0 } },
	{ name: 'Warm sunrise', c: { r: 1, g: 0.38, b: 0.06, w: 0, ww: 0.6 } },
	{ name: 'Moon', c: { r: 0, g: 0.03, b: 0.18, w: 0, ww: 0 } },
];

const CHANNEL_META: Record<ChannelKey, { label: string; accent: string }> = {
	r: { label: 'Red', accent: '#ff5d6c' },
	g: { label: 'Green', accent: '#4ee08a' },
	b: { label: 'Blue', accent: '#4aa8ff' },
	w: { label: 'White', accent: '#e9f4ff' },
	ww: { label: 'Warm white', accent: '#ffc77a' },
};

let nextId = 0;

/**
 * Color editor for one strip color. Shows only the channels the strip type has:
 * RGB picker + R/G/B sliders (rgb, rgbw, rgbww), W (white, rgbw, rgbww), WW (rgbww).
 *
 *   <al-color-editor [(color)]="c" [stripType]="'rgbw'" />
 */
@Component({
	selector: 'al-color-editor',
	imports: [SliderField],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<div class="ce-top">
			<div class="ce-preview" [style.background]="preview()" aria-hidden="true"></div>
			@if (hasRgb()) {
				<label class="field ce-pick">
					<span>RGB</span>
					<input type="color" [value]="hex()" (input)="onHex($event)" [attr.aria-label]="'RGB color'" />
				</label>
			}
			<div class="ce-swatches" role="group" aria-label="Quick colors">
				@for (s of swatches; track s.name) {
					<button
						type="button"
						class="ce-swatch"
						[title]="s.name"
						[attr.aria-label]="s.name"
						[style.background]="swatchCss(s.c)"
						(click)="pick(s.c)"
					></button>
				}
			</div>
		</div>
		<div class="ce-sliders">
			@for (ch of channels(); track ch) {
				<al-slider-field
					[label]="meta[ch].label"
					[accent]="meta[ch].accent"
					[value]="channel(ch)"
					(valueChange)="setChannel(ch, $event)"
					[step]="0.005"
				/>
			}
		</div>
	`,
	styles: `
		:host {
			display: flex;
			flex-direction: column;
			gap: 10px;
		}
		.ce-top {
			display: flex;
			align-items: flex-end;
			gap: 10px;
			flex-wrap: wrap;
		}
		.ce-preview {
			width: 44px;
			height: 44px;
			border-radius: 10px;
			border: 1px solid var(--border-strong);
			box-shadow: 0 0 18px -4px currentColor;
			flex: none;
		}
		.ce-pick input {
			width: 44px;
			height: 28px;
			padding: 0;
			border: 1px solid var(--border-strong);
			border-radius: 6px;
			background: transparent;
			cursor: pointer;
		}
		.ce-swatches {
			display: flex;
			gap: 6px;
			flex-wrap: wrap;
		}
		.ce-swatch {
			width: 22px;
			height: 22px;
			border-radius: 50%;
			border: 1px solid var(--border-strong);
			cursor: pointer;
			padding: 0;
			&:hover {
				transform: scale(1.12);
			}
		}
		.ce-sliders {
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
			gap: 6px 14px;
		}
	`,
})
export class ColorEditor {
	readonly color = model.required<Color>();
	readonly stripType = input<StripType>('rgbw');
	protected readonly swatches = COLOR_SWATCHES;
	protected readonly meta = CHANNEL_META;
	protected readonly id = `al-ce-${nextId++}`;

	protected readonly channels = computed(() => STRIP_CHANNELS[this.stripType()]);
	protected readonly hasRgb = computed(() => this.stripType() !== 'white');
	protected readonly hex = computed(() => rgbToHex(this.color()));
	protected readonly preview = computed(() => cssColor(this.stripType(), this.color()));

	protected swatchCss(c: Color): string {
		return cssColor(this.stripType(), c);
	}

	protected channel(ch: ChannelKey): number {
		return this.color()[ch] ?? 0;
	}

	protected setChannel(ch: ChannelKey, v: number): void {
		this.color.set(roundColor({ ...this.color(), [ch]: v }));
	}

	protected onHex(e: Event): void {
		this.color.set(roundColor(hexToRgb((e.target as HTMLInputElement).value, this.color())));
	}

	protected pick(c: Color): void {
		this.color.set(roundColor({ ...c }));
	}
}
