import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ConnectionService } from '../../core/connection.service';
import { DeviceStore } from '../../core/device-store.service';
import { TankCard } from './tank-card';

@Component({
	selector: 'al-dashboard-page',
	imports: [TankCard, RouterLink],
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<div class="head">
			<div>
				<h1>Tanks</h1>
				<p class="dim">{{ summary() }}</p>
			</div>
			<span class="spacer"></span>
			<button class="btn" type="button" (click)="allPower(false)" [disabled]="!devices().length">All off</button>
			<button class="btn" type="button" (click)="allPower(true)" [disabled]="!devices().length">All on</button>
		</div>
		@if (devices().length) {
			<div class="grid">
				@for (d of devices(); track d.id) {
					<al-tank-card [device]="d" />
				}
			</div>
		} @else {
			<div class="panel empty">
				@if (conn.mode() === 'connecting') {
					<p>Looking for tanks…</p>
				} @else {
					<p>No tanks found yet.</p>
					<p class="dim">Power on a panel on the same network, or add one by URL in <a routerLink="/settings">Settings</a>.</p>
				}
			</div>
		}
	`,
	styles: `
		.head {
			display: flex;
			align-items: flex-end;
			gap: 8px;
			margin-bottom: 18px;
			h1 {
				font-size: 26px;
			}
			p {
				margin: 4px 0 0;
			}
		}
		.grid {
			display: grid;
			grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
			gap: 20px;
		}
		.empty {
			text-align: center;
			padding: 48px;
		}
	`,
})
export class DashboardPage {
	private readonly store = inject(DeviceStore);
	protected readonly conn = inject(ConnectionService);
	protected readonly devices = this.store.devices;
	protected readonly summary = computed(() => {
		const d = this.devices();
		const on = d.filter((x) => x.state?.power).length;
		const w = d.reduce((a, x) => a + (x.state?.powerW ?? 0), 0);
		return d.length ? `${d.length} tank${d.length === 1 ? '' : 's'} · ${on} lit · ${w.toFixed(0)} W total` : '';
	});

	constructor() {
		// Strip types come from each device's config: load them once per device (never wake a sleeping tank for it).
		effect(() => {
			for (const d of this.devices()) if ((!d.config || d.configCached) && d.online && !d.asleep) void this.store.ensureDetails(d.id).catch(() => undefined);
		});
	}

	allPower(on: boolean): void {
		for (const d of this.devices()) if (d.state) void this.store.patchState(d.id, { power: on }).catch(() => undefined);
	}
}
