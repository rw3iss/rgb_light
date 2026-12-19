import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { ClockService } from '../../core/clock.service';
import { DeviceStore } from '../../core/device-store.service';
import type { DeviceView } from '../../core/models';
import { IANA_TO_POSIX, browserTz, ianaToPosix, isValidPosixTz } from '../../core/tz';
import { fmtTod } from '../../core/view-utils';

/** Device clock vs PC clock + "Sync time" (epoch + POSIX TZ). */
@Component({
	selector: 'al-clock-panel',
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<section class="panel">
			<div class="panel-title">Clock</div>
			<div class="clocks">
				<div>
					<div class="lbl">Tank</div>
					<div class="big mono">{{ deviceTime() }}</div>
					<div class="faint small">{{ device().state?.time?.tz || '—' }} · {{ sourceLabel() }}</div>
				</div>
				<div>
					<div class="lbl">This computer</div>
					<div class="big mono">{{ pcTime() }}</div>
					<div class="faint small">{{ iana }}</div>
				</div>
			</div>
			<p class="drift" [class.warn-text]="driftBad()">{{ driftLabel() }}</p>
			<div class="tz">
				<label class="field"
					>Time zone
					<select (change)="pickZone($any($event.target).value)">
						@for (z of zones; track z) {
							<option [value]="z" [selected]="zone() === z">{{ z }}</option>
						}
					</select>
				</label>
				<label class="field"
					>POSIX TZ
					<input type="text" class="mono" [value]="posix()" (input)="posix.set($any($event.target).value)" [class.bad]="!posixOk()" spellcheck="false" />
				</label>
			</div>
			<div class="row">
				@if (!posixOk()) {
					<span class="danger-text small">Not a valid POSIX TZ string.</span>
				}
				<span class="spacer"></span>
				<button class="btn primary" type="button" [disabled]="busy() || !posixOk() || !device().state" (click)="sync()">{{ busy() ? 'Syncing…' : 'Sync time' }}</button>
			</div>
		</section>
	`,
	styles: `
		section {
			display: flex;
			flex-direction: column;
			gap: 12px;
		}
		.clocks {
			display: grid;
			grid-template-columns: 1fr 1fr;
			gap: 12px;
		}
		.lbl {
			font-size: 11px;
			color: var(--text-dim);
			text-transform: uppercase;
			letter-spacing: 0.08em;
		}
		.big {
			font-size: 26px;
			font-weight: 600;
		}
		.small {
			font-size: 12px;
		}
		.drift {
			margin: 0;
			font-size: 13px;
		}
		.tz {
			display: grid;
			grid-template-columns: 1fr 1.4fr;
			gap: 10px;
		}
		.bad {
			border-color: var(--danger) !important;
		}
	`,
})
export class ClockPanel {
	private readonly store = inject(DeviceStore);
	private readonly clock = inject(ClockService);
	readonly device = input.required<DeviceView>();

	protected readonly iana = browserTz().iana;
	protected readonly zones = [...new Set([this.iana, ...Object.keys(IANA_TO_POSIX)])].sort();
	protected readonly zone = signal(this.iana);
	protected readonly posix = signal(browserTz().posix);
	protected readonly posixOk = computed(() => isValidPosixTz(this.posix()));
	protected readonly busy = signal(false);

	protected readonly deviceTime = computed(() => {
		this.clock.now();
		const v = this.device();
		if (!v.state) return '--:--:--';
		return fmtTod(v.state.time.tod + (Date.now() - v.stateAt) / 1000, true);
	});
	protected readonly pcTime = computed(() => {
		const d = new Date(this.clock.now());
		return fmtTod(d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds(), true);
	});
	/** Difference between the tank's local time of day and the PC's (s). */
	private readonly drift = computed(() => {
		const now = this.clock.now();
		const v = this.device();
		if (!v.state) return null;
		const d = new Date(now);
		const pcTod = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
		let diff = v.state.time.tod + (now - v.stateAt) / 1000 - pcTod;
		if (diff > 43200) diff -= 86400;
		if (diff < -43200) diff += 86400;
		return Math.round(diff);
	});
	protected readonly driftBad = computed(() => Math.abs(this.drift() ?? 0) > 30 || this.device().state?.time.valid === false);
	protected readonly driftLabel = computed(() => {
		const d = this.drift();
		if (d === null) return 'Waiting for the tank…';
		if (this.device().state?.time.valid === false) return 'The tank has no valid time yet — sync it.';
		if (Math.abs(d) <= 2) return 'In sync with this computer.';
		const abs = Math.abs(d);
		const txt = abs >= 3600 ? `${(abs / 3600).toFixed(1)} h` : abs >= 60 ? `${Math.floor(abs / 60)} min ${abs % 60} s` : `${abs} s`;
		return `Tank is ${txt} ${d > 0 ? 'ahead' : 'behind'}.`;
	});
	protected readonly sourceLabel = computed(() => {
		const t = this.device().state?.time;
		return t ? ({ none: 'not set', rtc: 'from RTC', ntp: 'from NTP', api: 'set by app' } as const)[t.source] : '';
	});

	pickZone(z: string): void {
		this.zone.set(z);
		this.posix.set(ianaToPosix(z));
	}

	async sync(): Promise<void> {
		this.busy.set(true);
		try {
			await this.store.setTime(this.device().id, { epoch: Math.round(Date.now() / 1000), tz: this.posix().trim() });
		} catch {
			/* toast shown by the store */
		} finally {
			this.busy.set(false);
		}
	}
}
