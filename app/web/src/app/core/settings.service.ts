import { Injectable, signal } from '@angular/core';
import { type AppSettings, DEFAULT_SETTINGS } from './models';

const LS_KEY = 'aqualight.settings';

/**
 * App settings. Kept in localStorage (synchronous, needed before IndexedDB / server are up)
 * and mirrored into the 'settings' collection by PersistenceService.
 */
@Injectable({ providedIn: 'root' })
export class SettingsService {
	readonly settings = signal<AppSettings>(this.load());
	/** Called after every update (ConnectionService mirrors settings into the 'settings' collection). */
	onChange: ((s: AppSettings) => void) | null = null;

	update(patch: Partial<AppSettings>): void {
		const next = { ...this.settings(), ...patch };
		this.settings.set(next);
		try {
			localStorage.setItem(LS_KEY, JSON.stringify(next));
		} catch {
			/* private mode */
		}
		document.documentElement.dataset['theme'] = next.theme;
		this.onChange?.(next);
	}

	/** Base URL for the local server ('' = same origin). */
	baseUrl(): string {
		return this.settings().serverUrl.replace(/\/+$/, '');
	}

	private load(): AppSettings {
		let s = DEFAULT_SETTINGS;
		try {
			const raw = localStorage.getItem(LS_KEY);
			if (raw) s = { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<AppSettings>) };
		} catch {
			/* ignore */
		}
		if (typeof document !== 'undefined') document.documentElement.dataset['theme'] = s.theme;
		return s;
	}
}
