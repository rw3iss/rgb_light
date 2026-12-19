import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DeviceStore } from '../../core/device-store.service';
import type { DeviceView } from '../../core/models';
import { MODE_LABEL, deviceTodNow, fmtTod, seedOf, tankStrips } from '../../core/view-utils';
import { cssColor } from '../../core/color';
import { TankView } from '../../scene';
import { ClockService } from '../../core/clock.service';
import { Throttler } from '../../core/static-patch';
import { RadioStatusBar } from '../../ui/radio-status';

@Component({
	selector: 'al-tank-card',
	imports: [TankView, RouterLink, RadioStatusBar],
	host: { '[class.asleep]': 'device().asleep' },
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		@let v = device();
		<a class="stage" [routerLink]="['/tank', v.id]" [attr.aria-label]="'Open ' + v.name" [style.view-transition-name]="'tank-' + safeId()">
			<al-tank-view [strips]="strips()" [seed]="seed()" quality="card" />
			<div class="bars" aria-hidden="true">
				@for (s of swatches(); track $index) {
					<span [style.background]="s"></span>
				}
			</div>
		</a>
		<div class="body">
			<div class="row title">
				<span class="dot" [class.on]="v.online && !v.asleep" [class.sleep]="v.asleep" [attr.aria-label]="v.asleep ? 'Asleep' : v.online ? 'Online' : 'Offline'"></span>
				<a class="name" [routerLink]="['/tank', v.id]">{{ v.name }}</a>
				<span class="spacer"></span>
				<span class="mono dim" title="Device local time">{{ tod() }}</span>
			</div>
			<div class="row meta">
				<span class="chip">{{ modeLabel() }}</span>
				@if (v.state?.mode === 'schedule' || v.state?.mode === 'preview') {
					<span class="chip" title="Schedule">{{ v.state?.scheduleName || '—' }}</span>
				}
				@if (v.state?.mode === 'static' && (v.state?.sceneIndex ?? -1) >= 0) {
					<span class="chip">Scene {{ (v.state?.sceneIndex ?? 0) + 1 }}</span>
				}
				@if (v.state?.lastChange === 'panel') {
					<span class="chip panel" title="The last change was made with the buttons on the tank">Changed on the panel</span>
				}
				<span class="spacer"></span>
				<span class="mono dim">{{ watts() }}</span>
			</div>
			<al-radio-status [device]="v" [compact]="true" />
			<div class="row controls">
				<label class="switch" [title]="v.state?.power ? 'Turn off' : 'Turn on'">
					<input type="checkbox" [checked]="!!v.state?.power" [disabled]="!v.state" (change)="togglePower($event)" [attr.aria-label]="'Power ' + v.name" />
					<span></span>
				</label>
				<input
					type="range"
					min="0"
					max="1"
					step="0.01"
					[value]="v.state?.master ?? 0"
					[disabled]="!v.state"
					(input)="setMaster($event)"
					[attr.aria-label]="'Master brightness ' + v.name"
				/>
				<span class="mono pct">{{ masterPct() }}</span>
			</div>
		</div>
	`,
	styles: `
		:host {
			display: flex;
			flex-direction: column;
			overflow: hidden;
			border-radius: var(--radius);
			border: 1px solid var(--border);
			background: var(--surface);
			box-shadow: var(--shadow);
			transition: transform 0.2s, border-color 0.2s;
		}
		:host:hover {
			transform: translateY(-2px);
			border-color: var(--border-strong);
		}
		.stage {
			position: relative;
			display: block;
			aspect-ratio: 16 / 10;
			background: #02060c;
		}
		.bars {
			position: absolute;
			left: 10px;
			right: 10px;
			top: 8px;
			display: flex;
			gap: 4px;
			span {
				flex: 1;
				height: 3px;
				border-radius: 2px;
				box-shadow: 0 0 6px currentColor;
			}
		}
		.body {
			padding: 12px 14px 14px;
			display: flex;
			flex-direction: column;
			gap: 8px;
		}
		.title .name {
			color: var(--text);
			text-decoration: none;
			font-weight: 600;
			font-size: 15px;
			white-space: nowrap;
			overflow: hidden;
			text-overflow: ellipsis;
		}
		.meta {
			font-size: 12px;
			flex-wrap: wrap;
		}
		.panel {
			color: var(--warn);
			border-color: rgba(255, 181, 71, 0.4);
		}
		/* Asleep: last known state, dimmed (not offline). */
		:host(.asleep) .stage,
		:host(.asleep) .meta,
		:host(.asleep) .controls {
			opacity: 0.55;
		}
		.dot.sleep {
			background: transparent;
			border: 1px solid var(--text-faint);
		}
		.pct {
			width: 40px;
			text-align: right;
			font-size: 12px;
		}
	`,
})
export class TankCard {
	private readonly store = inject(DeviceStore);
	private readonly clock = inject(ClockService);
	readonly device = input.required<DeviceView>();
	protected readonly strips = computed(() => tankStrips(this.device()));
	protected readonly seed = computed(() => seedOf(this.device().id));
	protected readonly safeId = computed(() => this.device().id.replace(/[^a-zA-Z0-9_-]/g, '_'));
	protected readonly swatches = computed(() => this.strips().map((s) => (s.enabled === false ? '#000' : cssColor(s.type, s.color))));
	protected readonly modeLabel = computed(() => {
		const st = this.device().state;
		if (!st) return this.device().asleep ? 'Asleep' : this.device().online ? 'Loading…' : 'Offline';
		if (!st.power) return 'Power off';
		return MODE_LABEL[st.mode] ?? st.mode;
	});
	protected readonly tod = computed(() => {
		this.clock.now();
		const t = deviceTodNow(this.device());
		return t === null ? '--:--' : fmtTod(t);
	});
	protected readonly watts = computed(() => {
		const w = this.device().state?.powerW;
		return w === undefined ? '' : `${w.toFixed(1)} W`;
	});
	protected readonly masterPct = computed(() => `${Math.round((this.device().state?.master ?? 0) * 100)}%`);
	private readonly throttler = new Throttler(100);

	togglePower(ev: Event): void {
		void this.store.patchState(this.device().id, { power: (ev.target as HTMLInputElement).checked }).catch(() => undefined);
	}

	setMaster(ev: Event): void {
		const v = Number((ev.target as HTMLInputElement).value);
		this.throttler.run('master', () => void this.store.patchState(this.device().id, { master: v }).catch(() => undefined));
	}
}
