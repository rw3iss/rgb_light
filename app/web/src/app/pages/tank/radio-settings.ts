import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { DeviceStore } from '../../core/device-store.service';
import type { DeviceView } from '../../core/models';
import { radioConfig, validateRadio, withNetworkSettings } from '../../core/radio';
import type { DeviceConfig, HotspotMode, NetworkMode, RadioConfig, RadioMode } from '../../core/shared';
import { ConfirmService } from '../../ui/confirm-dialog';
import { RadioStatusBar } from '../../ui/radio-status';

interface Choice<T> {
	id: T;
	label: string;
	help: string;
}

const MODES: Choice<RadioMode>[] = [
	{ id: 'ble', label: 'Bluetooth — quiet (default)', help: 'Wi-Fi sleeps; Bluetooth only announces the tank (every 2 s by default, no data). Opening the tank in the app wakes Wi-Fi (a few seconds). Least radio time and power.' },
	{ id: 'wifi', label: 'Wi-Fi always on', help: 'Always reachable at once. Uses more radio time. Use it when nothing can wake the tank over Bluetooth (no server Bluetooth, iPhone).' },
	{ id: 'off', label: 'Off — panel wake only', help: 'No radio until you hold POWER + MODE for 3 s on the panel, or a sync check-in. The lights keep running their schedule.' },
];
const NETWORKS: Choice<NetworkMode>[] = [
	{ id: 'home', label: 'Home Wi-Fi', help: 'Joins your home network (set with Wi-Fi provisioning in Settings). Phones and the server reach the tank as usual.' },
	{ id: 'shared', label: 'Shared AquaLight network', help: 'All tanks use one network that one of them hosts. Use it when no home Wi-Fi reaches the tanks. Phones and the server PC must join this network to reach the tanks.' },
];
const HOTSPOTS: Choice<HotspotMode>[] = [
	{ id: 'auto', label: 'Automatic', help: 'Opens the tank’s own AquaLight-… network when Wi-Fi is awake but cannot join a network in 20 s.' },
	{ id: 'onDemand', label: 'Only on request', help: 'Opens only with Open hotspot or on the panel (POWER + DOWN 3 s).' },
];

/** "Radio" section of the tank page: the DeviceConfig.radio policy, status and actions. */
@Component({
	selector: 'al-radio-settings',
	imports: [RadioStatusBar],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './radio-settings.html',
	styleUrl: './radio-settings.scss',
})
export class RadioSettings {
	private readonly store = inject(DeviceStore);
	private readonly confirm = inject(ConfirmService);
	readonly device = input.required<DeviceView>();
	/** Saved device config (radio missing = RADIO_DEFAULTS). */
	readonly config = input.required<DeviceConfig>();
	readonly busy = input(false);
	readonly save = output<RadioConfig>();
	/** A wake / hotspot request succeeded (the page reloads details that failed while asleep). */
	readonly woke = output<void>();

	protected readonly modes = MODES;
	protected readonly networks = NETWORKS;
	protected readonly hotspots = HOTSPOTS;
	protected readonly uid = Math.random().toString(36).slice(2, 8);

	protected readonly saved = computed(() => radioConfig(this.config()));
	protected readonly draft = signal<RadioConfig | null>(null);
	protected readonly r = computed(() => this.draft() ?? this.saved());
	protected readonly errors = computed(() => validateRadio(this.r()));
	protected readonly valid = computed(() => Object.keys(this.errors()).length === 0);
	protected readonly dirty = computed(() => this.draft() !== null && JSON.stringify(this.draft()) !== JSON.stringify(this.saved()));
	protected readonly showPass = signal(false);
	protected readonly applying = signal(false);
	protected readonly applyResult = signal<string | null>(null);

	/** Other tanks the network settings can be copied to (same feed; BLE links cannot read config). */
	protected readonly others = computed(() => {
		const self = this.device();
		const demo = self.source === 'demo';
		return this.store.devices().filter((d) => d.id !== self.id && (d.source === 'demo') === demo && d.source !== 'ble' && (d.online || d.asleep));
	});

	constructor() {
		// A new config from the device resets an unchanged draft.
		effect(() => {
			this.config();
			untracked(() => {
				if (!this.dirty()) this.draft.set(null);
			});
		});
	}

	set<K extends keyof RadioConfig>(key: K, value: RadioConfig[K]): void {
		this.draft.set({ ...this.r(), [key]: value });
	}

	num(ev: Event): number {
		const v = (ev.target as HTMLInputElement).value;
		return v === '' ? NaN : Number(v);
	}

	revert(): void {
		this.draft.set(null);
	}

	submit(): void {
		const d = this.draft();
		if (d && this.valid()) this.save.emit({ ...d, sharedSsid: d.sharedSsid.trim() });
	}

	/** Called by the parent after a successful save. */
	savedOk(): void {
		this.draft.set(null);
	}

	async applyToAll(): Promise<void> {
		const r = this.saved();
		const targets = this.others();
		if (!targets.length) return;
		const ok = await this.confirm.ask({
			title: 'Apply network settings to all tanks?',
			message: `${targets.map((t) => t.name).join(', ')} will use the shared network "${r.sharedSsid}" with this password the next time their Wi-Fi wakes. Their other radio settings stay. Phones and the server PC must join "${r.sharedSsid}" to reach the tanks.`,
			confirmLabel: `Apply to ${targets.length} tank${targets.length === 1 ? '' : 's'}`,
		});
		if (!ok) return;
		this.applying.set(true);
		this.applyResult.set(null);
		const failed: string[] = [];
		for (const t of targets) {
			try {
				await this.store.ensureDetails(t.id);
				const cfg = this.store.device(t.id)?.config;
				if (!cfg) throw new Error('no config');
				await this.store.putConfig(t.id, withNetworkSettings(cfg, r));
			} catch {
				failed.push(t.name);
			}
		}
		this.applying.set(false);
		const done = targets.length - failed.length;
		this.applyResult.set(failed.length ? `Applied to ${done} of ${targets.length}. Failed: ${failed.join(', ')}.` : `Applied to ${done} tank${done === 1 ? '' : 's'}.`);
	}
}
