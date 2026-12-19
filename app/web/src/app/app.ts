import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { ConnectionService } from './core/connection.service';
import { DeviceStore } from './core/device-store.service';
import { ViewSync } from './core/view-sync.service';
import { ConfirmHost } from './ui/confirm-dialog';

@Component({
	selector: 'app-root',
	imports: [RouterOutlet, RouterLink, RouterLinkActive, ConfirmHost],
	changeDetection: ChangeDetectionStrategy.OnPush,
	styleUrl: './app.scss',
	template: `
		<header class="top">
			<a class="brand" routerLink="/" aria-label="AquaLight home">
				<svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
					<defs>
						<linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#38d6c9" /><stop offset="1" stop-color="#4aa8ff" /></linearGradient>
					</defs>
					<path d="M16 3c5 6 9 10.5 9 15a9 9 0 0 1-18 0c0-4.5 4-9 9-15z" fill="url(#lg)" />
					<path d="M11 19a5 5 0 0 0 5 5" stroke="#fff" stroke-opacity=".7" stroke-width="2" fill="none" stroke-linecap="round" />
				</svg>
				<span>AquaLight</span>
			</a>
			<nav aria-label="Main">
				<a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Tanks</a>
				<a routerLink="/library" routerLinkActive="active">Library</a>
				<a routerLink="/settings" routerLinkActive="active">Settings</a>
			</nav>
			<span class="spacer"></span>
			<span class="conn" [class]="conn.mode()" role="status">
				<span class="dot" [class.on]="conn.mode() === 'online'"></span>
				@switch (conn.mode()) {
					@case ('online') { Server connected }
					@case ('demo') { Demo mode }
					@default { Connecting… }
				}
			</span>
		</header>
		@if (conn.mode() === 'demo') {
			<div class="banner" role="note">
				<strong>Demo mode</strong> —
				@if (conn.demoReason() === 'offline') {
					offline mode is on (Settings).
				} @else {
					the local AquaLight server is not reachable.
				}
				Two simulated tanks run in this browser; everything works locally and is saved on this device.
			</div>
		}
		<main>
			<router-outlet />
		</main>
		@if (updateReady()) {
			<div class="toast update" role="status">
				A new version of AquaLight is ready.
				<button class="btn small primary" type="button" (click)="reload()">Reload</button>
			</div>
		}
		@if (toast(); as t) {
			<div class="toast" role="alert" (click)="toast.set(null)">{{ t }}</div>
		}
		<al-confirm-host />
	`,
})
export class App {
	protected readonly conn = inject(ConnectionService);
	private readonly store = inject(DeviceStore);
	protected readonly toast = signal<string | null>(null);
	protected readonly updateReady = signal(false);
	private toastTimer: ReturnType<typeof setTimeout> | null = null;

	constructor() {
		this.conn.start();
		inject(ViewSync); // view messages to the server (keeps open tank pages awake)
		const sw = inject(SwUpdate);
		if (sw.isEnabled) sw.versionUpdates.subscribe((e) => e.type === 'VERSION_READY' && this.updateReady.set(true));
		effect(() => {
			const e = this.store.lastError();
			if (!e) return;
			this.toast.set(e.message);
			if (this.toastTimer) clearTimeout(this.toastTimer);
			this.toastTimer = setTimeout(() => this.toast.set(null), 5000);
		});
	}

	protected reload(): void {
		location.reload();
	}
}
