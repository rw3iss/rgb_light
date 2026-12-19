import { DOCUMENT, DestroyRef, Injectable, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { LiveService } from './live.service';
import { viewMessage } from './radio';

/**
 * Tells the local server what the UI shows (`{type:'view', visible, open}` on WS /ws), so it keeps
 * open tank pages awake and lets the other tanks sleep. Sent on every (re)connect, on tab
 * visibility changes and when the open tank page (route /tank/:id) changes. The app shell injects it.
 */
@Injectable({ providedIn: 'root' })
export class ViewSync {
	private readonly live = inject(LiveService);
	private readonly doc = inject(DOCUMENT);
	private readonly router = inject(Router);
	private readonly visible = signal(this.doc.visibilityState !== 'hidden');
	private readonly url = signal(this.router.url);

	/** Inject once (app shell) to start. */
	constructor() {
		const onVis = () => this.visible.set(this.doc.visibilityState !== 'hidden');
		this.doc.addEventListener('visibilitychange', onVis);
		const sub = this.router.events.subscribe((e) => {
			if (e instanceof NavigationEnd) this.url.set(e.urlAfterRedirects);
		});
		inject(DestroyRef).onDestroy(() => {
			this.doc.removeEventListener('visibilitychange', onVis);
			sub.unsubscribe();
		});
		let last = '';
		let lastSession = -1;
		effect(() => {
			const session = this.live.sessions();
			if (!this.live.connected()) return;
			const msg = viewMessage(this.visible(), this.url());
			const json = JSON.stringify(msg);
			if (json === last && session === lastSession) return;
			if (this.live.send(msg)) {
				last = json;
				lastSession = session;
			}
		});
	}
}
