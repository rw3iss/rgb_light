import { ConfirmService } from '../../ui/confirm-dialog';
import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ConnectionService } from '../../core/connection.service';
import { DemoSimulator } from '../../core/demo-simulator.service';
import { DeviceStore } from '../../core/device-store.service';
import { PersistenceService } from '../../core/persistence.service';
import { ServerApi } from '../../core/server-api.service';
import { SettingsService } from '../../core/settings.service';
import { BleTransport } from '../../core/transport/ble-transport.service';

@Component({
	selector: 'al-settings-page',
	imports: [DatePipe],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './settings-page.html',
	styleUrl: './settings-page.scss',
})
export class SettingsPage {
	protected readonly settings = inject(SettingsService);
	protected readonly conn = inject(ConnectionService);
	protected readonly db = inject(PersistenceService);
	protected readonly store = inject(DeviceStore);
	private readonly api = inject(ServerApi);
	private readonly demo = inject(DemoSimulator);
	private readonly confirm = inject(ConfirmService);
	private readonly ble = inject(BleTransport);
	private readonly router = inject(Router);

	protected readonly serverUrl = signal(this.settings.settings().serverUrl);
	protected readonly addUrl = signal('');
	protected readonly msg = signal<{ text: string; bad?: boolean } | null>(null);
	protected readonly busy = signal<string | null>(null);
	protected readonly bleSupported = BleTransport.supported();
	protected readonly bleDevice = signal<string | null>(null);
	protected readonly wifiSsid = signal('');
	protected readonly wifiPass = signal('');

	private say(text: string, bad = false): void {
		this.msg.set({ text, bad });
	}

	private async task(name: string, fn: () => Promise<string | void>): Promise<void> {
		this.busy.set(name);
		try {
			const r = await fn();
			if (r) this.say(r);
		} catch (e) {
			this.say(e instanceof Error ? e.message : String(e), true);
		} finally {
			this.busy.set(null);
		}
	}

	saveServer(): void {
		const url = this.serverUrl().trim().replace(/\/+$/, '');
		if (url && !/^https?:\/\//.test(url)) {
			this.say('Server URL must start with http:// or https://', true);
			return;
		}
		this.settings.update({ serverUrl: url });
		void this.task('server', async () => {
			await this.conn.restart();
			return this.conn.mode() === 'online' ? 'Connected to the server.' : 'Server not reachable — staying in demo mode.';
		});
	}

	setOffline(on: boolean): void {
		this.settings.update({ offline: on });
		void this.conn.restart();
	}

	setTheme(theme: 'dark' | 'light'): void {
		this.settings.update({ theme });
	}

	addDevice(): void {
		const url = this.addUrl().trim();
		if (!/^https?:\/\/.+/.test(url)) {
			this.say('Enter a device URL like http://192.168.1.40', true);
			return;
		}
		void this.task('add', async () => {
			if (this.conn.mode() === 'online') {
				const d = await this.api.addDevice(url);
				this.addUrl.set('');
				return `Added ${d?.name ?? url}.`;
			}
			const urls = [...new Set([...this.settings.settings().manualUrls, url])];
			this.settings.update({ manualUrls: urls });
			this.addUrl.set('');
			return 'Saved. It will be added when the server is reachable.';
		});
	}

	removeManual(url: string): void {
		this.settings.update({ manualUrls: this.settings.settings().manualUrls.filter((u) => u !== url) });
	}

	discover(): void {
		void this.task('discover', async () => {
			await this.api.discover();
			return 'Discovery scan started. New tanks appear on the Tanks page.';
		});
	}

	syncNow(): void {
		void this.task('sync', async () => {
			await this.db.syncAll();
			const s = this.db.lastSync();
			if (s?.error) throw new Error(`Sync failed: ${s.error}`);
			return `Synced: ${s?.pulled ?? 0} pulled, ${s?.pushed ?? 0} pushed.`;
		});
	}

	async exportData(): Promise<void> {
		const bundle = await this.db.exportAll();
		const blob = new Blob([JSON.stringify({ ...bundle, localSettings: this.settings.settings() }, null, '\t')], { type: 'application/json' });
		const a = document.createElement('a');
		a.href = URL.createObjectURL(blob);
		a.download = `aqualight-export-${new Date().toISOString().slice(0, 10)}.json`;
		a.click();
		setTimeout(() => URL.revokeObjectURL(a.href), 1000);
		this.say('Export downloaded.');
	}

	importData(ev: Event): void {
		const input = ev.target as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		void this.task('import', async () => {
			const n = await this.db.importAll(JSON.parse(await file.text()));
			return `Imported ${n} record${n === 1 ? '' : 's'} (newer copies win).`;
		});
	}

	async resetDemo(): Promise<void> {
		const ok = await this.confirm.ask({ title: 'Reset demo tanks?', message: 'Reset the two demo tanks to their original programs and settings?', confirmLabel: 'Reset', danger: true });
		if (!ok) return;
		this.demo.reset();
		void this.conn.restart();
		this.say('Demo tanks reset.');
	}

	connectBle(): void {
		void this.task('ble', async () => {
			const info = await this.ble.connect();
			this.bleDevice.set(info.id);
			return `Connected to ${info.name} over Bluetooth.`;
		});
	}

	sendWifi(): void {
		const id = this.bleDevice();
		if (!id) return;
		void this.task('wifi', async () => {
			await this.store.setWifi(id, { ssid: this.wifiSsid(), pass: this.wifiPass() });
			this.wifiPass.set('');
			return 'Wi-Fi credentials sent. The tank reboots and joins the network.';
		});
	}

	openBleTank(): void {
		const id = this.bleDevice();
		if (id) void this.router.navigate(['/tank', id]);
	}
}
