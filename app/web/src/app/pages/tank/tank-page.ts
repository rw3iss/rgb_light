import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { DeviceStore } from '../../core/device-store.service';
import { PersistenceService } from '../../core/persistence.service';
import { ClockService } from '../../core/clock.service';
import { SettingsService } from '../../core/settings.service';
import type { DeviceView, ScheduleDraft, UserProgram } from '../../core/models';
import { DAY, type Color, type DeviceConfig, type DriveConfig, type PanelLedConfig, type RadioConfig, type Schedule, clamp01, previewAt, scaleColor } from '../../core/shared';
import { MODE_LABEL, deviceTodNow, fmtTod, seedOf, tankStrips } from '../../core/view-utils';
import { TankView, type TankStrip } from '../../scene';
import { TimelineEditor } from '../../editor/timeline-editor';
import { ensureTimelines } from '../../editor/keyframe-ops';
import { LibraryStore } from '../../library/library-store.service';
import { adaptPreset, applyEffectToSchedule } from '../../library/adapt';
import { colorSetSchedule } from '../../library/color-sets';
import { LiveControls } from './live-controls';
import { ClockPanel } from './clock-panel';
import { HardwareConfig } from './hardware-config';
import { PanelTab } from './panel-tab';
import { RadioSettings } from './radio-settings';
import { PanelLedSettings } from './panel-led-settings';
import { PowerSettings } from './power-settings';
import { RadioStatusBar } from '../../ui/radio-status';
import { diffSchedules } from './diff';
import { applyOrder, byPosition } from '../../core/strip-order';

type Tab = 'program' | 'panel' | 'hardware' | 'device';
const SPEEDS = [1, 60, 600, 3600];

/**
 * Tank detail / editor. Route `tank/:id` edits a real (or demo) tank; route `program/:programId`
 * edits a user program from the library against its saved strip config (no live device).
 */
@Component({
	selector: 'al-tank-page',
	imports: [TankView, TimelineEditor, LiveControls, ClockPanel, HardwareConfig, PanelTab, RadioSettings, PanelLedSettings, PowerSettings, RadioStatusBar, RouterLink],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './tank-page.html',
	styleUrl: './tank-page.scss',
})
export class TankPage {
	private readonly store = inject(DeviceStore);
	private readonly db = inject(PersistenceService);
	private readonly library = inject(LibraryStore);
	private readonly router = inject(Router);
	private readonly clock = inject(ClockService);

	// route params / query params (withComponentInputBinding)
	readonly id = input<string>();
	readonly programId = input<string>();
	readonly preset = input<string>();
	readonly program = input<string>();
	/** Library color set id: start a new draft schedule from its colors. */
	readonly colorset = input<string>();

	private readonly settings = inject(SettingsService);
	/** Per-view override of the global auto-rotate setting (null = follow Settings). */
	protected readonly heroRotateOverride = signal<boolean | null>(null);
	protected readonly heroRotate = computed(() => this.heroRotateOverride() ?? this.settings.settings().autoRotate);
	protected readonly speeds = SPEEDS;
	protected readonly modeLabel = MODE_LABEL;
	protected readonly fmt = fmtTod;
	protected readonly tab = signal<Tab>('program');
	protected readonly isProgram = computed(() => !!this.programId());
	protected readonly device = this.store.deviceSignal(() => this.id() ?? null);
	protected readonly userProgram = signal<UserProgram | null>(null);
	protected readonly loadError = signal<string | null>(null);

	/** Strip config being edited against. */
	protected readonly config = computed<DeviceConfig | null>(() => (this.isProgram() ? (this.userProgram()?.config ?? null) : (this.device()?.config ?? null)));
	/** Pending (unsaved) config edits — hardware tab and timeline strip reordering share it. */
	protected readonly configDraft = signal<DeviceConfig | null>(null);
	/** Config the UI shows: pending edits over the saved config. */
	protected readonly workConfig = computed<DeviceConfig | null>(() => this.configDraft() ?? this.config());
	protected readonly configDirty = computed(() => {
		const d = this.configDraft();
		return !!d && JSON.stringify(d) !== JSON.stringify(this.config());
	});
	protected readonly title = computed(() => (this.isProgram() ? (this.userProgram()?.name ?? 'Program') : (this.device()?.name ?? 'Tank')));
	protected readonly safeId = computed(() => (this.id() ?? 'program').replace(/[^a-zA-Z0-9_-]/g, '_'));

	// ---- draft
	protected readonly draft = signal<Schedule | null>(null);
	private readonly baseJson = signal('');
	protected readonly draftSource = signal<string | null>(null);
	protected readonly dirty = computed(() => !!this.draft() && JSON.stringify(this.draft()) !== this.baseJson());
	protected readonly diff = computed(() => {
		const d = this.draft();
		if (!d) return null;
		const base = this.baseJson() ? (JSON.parse(this.baseJson()) as Schedule) : null;
		return diffSchedules(base, d);
	});
	protected readonly diffText = computed(() => {
		const d = this.diff();
		if (!d || !d.changed) return 'No changes';
		const cfg = this.config();
		const parts = d.strips.map((s) => {
			const name = cfg?.strips.find((x) => x.id === s.strip)?.name ?? `Strip ${s.strip}`;
			const bits = [s.added && `+${s.added}`, s.removed && `−${s.removed}`, s.changed && `~${s.changed}`].filter(Boolean).join(' ');
			return `${name} ${bits}`;
		});
		if (d.effectsChanged) parts.push(`effects ${d.effectsBefore}→${d.effectsAfter}`);
		if (d.renamed) parts.push('renamed');
		return parts.join(' · ') || 'Changed';
	});
	protected readonly publishing = signal(false);
	protected readonly published = signal(false);
	/** Shown after publish when the tank is not in Schedule mode. */
	protected readonly publishedNote = signal<string | null>(null);
	protected readonly savingConfig = signal(false);
	protected readonly savingRadio = signal(false);
	private readonly radioSettings = viewChild(RadioSettings);
	protected readonly savingPanelLeds = signal(false);
	private readonly panelLedSettings = viewChild(PanelLedSettings);
	protected readonly savingDrive = signal(false);
	private readonly powerSettings = viewChild(PowerSettings);

	/** A live control changed the tank: leave the local preview so the 3D view shows the real result. */
	onLiveChange(): void {
		if (this.previewOn() && !this.onDevice() && !this.isProgram()) this.stopPreview();
	}

	/** Timeline drag / ▲▼: new front→back order of strip ids -> pending config edit. */
	onReorder(ids: number[]): void {
		const cfg = this.workConfig();
		if (cfg) this.configDraft.set(applyOrder(cfg, ids));
	}

	saveWorkConfig(): void {
		const d = this.configDraft();
		if (d) void this.saveConfig(d);
	}

	// ---- preview
	protected readonly previewOn = signal(false);
	protected readonly playing = signal(false);
	protected readonly speed = signal(60);
	protected readonly onDevice = signal(false);
	protected readonly previewTod = signal(12 * 3600);
	protected readonly effectClock = signal(0);
	private liveTod = 12 * 3600;
	private rafId = 0;
	private lastFrame = 0;
	private lastUiSet = 0;

	protected readonly heroStrips = computed<TankStrip[]>(() => {
		const cfg = this.workConfig();
		if (this.previewOn() || this.isProgram() || !this.device()?.state) {
			return byPosition(cfg?.strips ?? []).map((s) => ({ type: s.type, color: { r: 0, g: 0, b: 0, w: 0, ww: 0 }, lengthIn: s.lengthIn, enabled: s.enabled, label: s.name }));
		}
		return tankStrips(this.device(), cfg);
	});
	/** Local preview sampler for the 3D view (draft schedule at the scrubbed time, with effects). */
	protected readonly sampler = computed(() => {
		if (!(this.previewOn() || this.isProgram())) return null;
		const sched = this.draft();
		const cfg = this.workConfig();
		if (!sched || !cfg) return null;
		const strips = byPosition(cfg.strips);
		const st = this.device()?.state;
		const master = st ? (st.power ? st.master : 0) : 1;
		const fx = st ? (st.effectsEnabled ? st.effectsLevel : 0) : 1;
		return (nowMs: number): Color[] => strips.map((s) => scaleColor(previewAt(sched, s.id, this.liveTod, nowMs / 1000, fx), clamp01(master)));
	});

	protected readonly deviceTod = computed(() => {
		this.clock.now();
		const t = deviceTodNow(this.device());
		return t === null ? '--:--' : fmtTod(t);
	});

	constructor() {
		const destroyRef = inject(DestroyRef);
		destroyRef.onDestroy(() => {
			cancelAnimationFrame(this.rafId);
			if (this.onDevice()) this.stopDevicePreview();
		});

		// Load the device details or the user program when the route changes.
		effect(() => {
			const id = this.id();
			const pid = this.programId();
			untracked(() => void this.load(id, pid));
		});

		// Autosave the draft (debounced) so edits survive reloads / offline.
		let saveTimer: ReturnType<typeof setTimeout> | null = null;
		effect(() => {
			const d = this.draft();
			const dirty = this.dirty();
			const key = this.draftKey();
			if (!d || !key || this.isProgram()) return;
			if (saveTimer) clearTimeout(saveTimer);
			saveTimer = setTimeout(() => {
				if (dirty) void this.db.put<ScheduleDraft>('drafts', key, { targetId: key, schedule: d, baseJson: untracked(this.baseJson), source: untracked(this.draftSource) ?? undefined });
				else void this.db.delete('drafts', key);
			}, 600);
		});

		// Program mode: always show the local preview, playing at 600x from "now".
		effect(() => {
			if (this.isProgram() && this.draft()) untracked(() => this.previewOn() || this.startPreview(true, 600));
		});
	}

	private draftKey(): string | null {
		return this.isProgram() ? `program.${this.programId()}` : (this.id() ?? null);
	}

	private async load(id: string | undefined, pid: string | undefined): Promise<void> {
		this.loadError.set(null);
		this.draft.set(null);
		this.configDraft.set(null);
		this.published.set(false);
		const now = new Date();
		this.liveTod = now.getHours() * 3600 + now.getMinutes() * 60;
		this.previewTod.set(this.liveTod);
		if (pid) {
			const p = await this.library.getProgram(pid);
			if (!p) {
				this.loadError.set('This program no longer exists.');
				return;
			}
			this.userProgram.set(p);
			const sched = ensureTimelines(p.schedule, p.config);
			this.baseJson.set(JSON.stringify(sched));
			this.draft.set(structuredClone(sched));
			this.draftSource.set(null);
			return;
		}
		if (!id) return;
		await this.waitForDevice(id);
		if (!this.store.device(id)) {
			this.loadError.set('Tank not found. It may be offline or was removed.');
			return;
		}
		try {
			await this.store.ensureDetails(id, true);
		} catch (e) {
			this.loadError.set(e instanceof Error ? e.message : String(e));
		}
		const v = this.store.device(id);
		const cfg = v?.config;
		if (!cfg) return;
		const published = v.schedule ? ensureTimelines(v.schedule, cfg) : null;
		const baseJson = published ? JSON.stringify(published) : '';
		this.baseJson.set(baseJson);

		let draft: Schedule | null = null;
		let source: string | null = null;
		const presetId = this.preset();
		const programId = this.program();
		const colorSetId = this.colorset();
		if (colorSetId) {
			if (!this.library.loaded()) await this.library.reload();
			const cs = this.library.colorSet(colorSetId);
			if (cs) {
				draft = colorSetSchedule(cs, cfg);
				source = `Color set: ${cs.name}`;
			}
		} else if (presetId) {
			const p = this.library.getPreset(presetId);
			if (p) {
				const res = adaptPreset(p, cfg);
				draft = p.kind === 'effect' ? applyEffectToSchedule(published ?? res.schedule, res.effect ?? res.staticEffect) : { ...res.schedule, name: p.name };
				source = `Preset: ${p.name}`;
			}
		} else if (programId) {
			const p = await this.library.getProgram(programId);
			if (p) {
				draft = ensureTimelines({ ...p.schedule, name: p.name }, cfg);
				source = `My program: ${p.name}`;
			}
		}
		if (!draft) {
			const saved = await this.db.get<ScheduleDraft>('drafts', id);
			if (saved) {
				draft = ensureTimelines(saved.schedule, cfg);
				source = saved.source ?? 'Saved draft';
			}
		}
		this.draftSource.set(source);
		this.draft.set(draft ?? (published ? structuredClone(published) : ensureTimelines({ version: 1, name: 'New schedule', transitionMs: 2000, timelines: [], effects: [] }, cfg)));
		if (presetId || programId || colorSetId) {
			// Drop the query param so a reload keeps the (autosaved) draft instead of re-applying.
			void this.router.navigate([], { queryParams: {}, replaceUrl: true });
			this.tab.set('program');
		}
	}

	/** The device list may still be arriving (first WS message / demo start). */
	private async waitForDevice(id: string): Promise<void> {
		for (let i = 0; i < 40 && !this.store.device(id); i++) await new Promise((r) => setTimeout(r, 100));
	}

	setScheduleName(name: string): void {
		const d = this.draft();
		if (d) this.draft.set({ ...d, name: name.slice(0, 40) });
	}

	discard(): void {
		const base = this.baseJson();
		if (base) this.draft.set(JSON.parse(base) as Schedule);
		this.draftSource.set(null);
	}

	async publish(): Promise<void> {
		const id = this.id();
		const d = this.draft();
		if (!id || !d) return;
		this.publishing.set(true);
		try {
			const clean: Schedule = { ...d, timelines: d.timelines.map((t) => ({ ...t, keys: [...t.keys].sort((a, b) => a.t - b.t) })) };
			await this.store.putSchedule(id, clean);
			if (this.onDevice()) this.stopDevicePreview();
			// Publishing stores the schedule only. A tank in Static or Off mode stays there
			// (switching it to Schedule would undo the static colors the user just set).
			const mode = this.store.device(id)?.state?.mode;
			this.publishedNote.set(mode === 'static' || mode === 'off' ? `Saved. The tank stays in ${MODE_LABEL[mode]} mode: select Schedule in Live controls to run it.` : null);
			this.baseJson.set(JSON.stringify(clean));
			this.draft.set(clean);
			this.draftSource.set(null);
			await this.db.delete('drafts', id);
			this.published.set(true);
			setTimeout(() => this.published.set(false), 2500);
			setTimeout(() => this.publishedNote.set(null), 8000);
		} catch {
			/* toast shown by the store */
		} finally {
			this.publishing.set(false);
		}
	}

	async saveProgram(): Promise<void> {
		const p = this.userProgram();
		const d = this.draft();
		if (!p || !d) return;
		const next = { ...p, name: d.name || p.name, schedule: d };
		await this.library.saveProgram(next);
		this.userProgram.set(next);
		this.baseJson.set(JSON.stringify(d));
		this.published.set(true);
		setTimeout(() => this.published.set(false), 2500);
	}

	async saveConfig(cfg: DeviceConfig): Promise<void> {
		if (this.isProgram()) {
			const p = this.userProgram();
			if (!p) return;
			const next = { ...p, config: cfg };
			await this.library.saveProgram(next);
			this.userProgram.set(next);
			this.configDraft.set(null);
			return;
		}
		const id = this.id();
		if (!id) return;
		this.savingConfig.set(true);
		try {
			await this.store.putConfig(id, cfg);
			this.configDraft.set(null);
			const d = this.draft();
			if (d) this.draft.set(ensureTimelines(d, cfg));
		} catch {
			/* toast */
		} finally {
			this.savingConfig.set(false);
		}
	}

	/** Save the radio policy on its own: the saved config + new radio (a pending hardware edit keeps it too). */
	async saveRadio(radio: RadioConfig): Promise<void> {
		const id = this.id();
		const cfg = this.config();
		if (!id || !cfg) return;
		this.savingRadio.set(true);
		try {
			await this.store.putConfig(id, { ...cfg, radio });
			const d = this.configDraft();
			if (d) this.configDraft.set({ ...d, radio });
			this.radioSettings()?.savedOk();
		} catch {
			/* toast */
		} finally {
			this.savingRadio.set(false);
		}
	}

	/** Save the panel LED setting on its own: the saved config + new panelLeds (a pending hardware edit keeps it too). */
	async savePanelLeds(panelLeds: PanelLedConfig): Promise<void> {
		const id = this.id();
		const cfg = this.config();
		if (!id || !cfg) return;
		this.savingPanelLeds.set(true);
		try {
			await this.store.putConfig(id, { ...cfg, panelLeds });
			const d = this.configDraft();
			if (d) this.configDraft.set({ ...d, panelLeds });
			this.panelLedSettings()?.savedOk();
		} catch {
			/* toast */
		} finally {
			this.savingPanelLeds.set(false);
		}
	}

	/** Save the strip power (drive) setting on its own: the saved config + new drive (a pending hardware edit keeps it too). */
	async saveDrive(drive: DriveConfig): Promise<void> {
		const id = this.id();
		const cfg = this.config();
		if (!id || !cfg) return;
		this.savingDrive.set(true);
		try {
			await this.store.putConfig(id, { ...cfg, drive });
			const d = this.configDraft();
			if (d) this.configDraft.set({ ...d, drive });
			this.powerSettings()?.savedOk();
		} catch {
			/* toast */
		} finally {
			this.savingDrive.set(false);
		}
	}

	/** A sleeping tank woke up: load what failed while it was asleep. */
	onWoke(): void {
		if (!this.isProgram() && (this.loadError() || !this.device()?.config)) void this.load(this.id(), undefined);
	}

	// ---- preview
	onTimelineTod(t: number): void {
		this.liveTod = t;
		this.previewTod.set(t);
		if (!this.previewOn()) this.startPreview(false);
		else if (this.onDevice()) this.sendDevicePreview();
	}

	onScrub(ev: Event): void {
		this.onTimelineTod(Number((ev.target as HTMLInputElement).value));
	}

	startPreview(play: boolean, speed = this.speed()): void {
		this.previewOn.set(true);
		this.speed.set(speed);
		if (play) this.play();
	}

	stopPreview(): void {
		this.pause();
		this.previewOn.set(false);
		if (this.onDevice()) this.stopDevicePreview();
	}

	togglePlay(): void {
		if (this.playing()) this.pause();
		else {
			if (!this.previewOn()) this.previewOn.set(true);
			this.play();
		}
	}

	setSpeed(s: number): void {
		this.speed.set(s);
		if (this.onDevice()) this.sendDevicePreview();
	}

	private play(): void {
		this.playing.set(true);
		this.lastFrame = performance.now();
		cancelAnimationFrame(this.rafId);
		const step = (now: number) => {
			const dt = Math.min(0.25, (now - this.lastFrame) / 1000);
			this.lastFrame = now;
			this.liveTod = (this.liveTod + dt * this.speed()) % DAY;
			if (now - this.lastUiSet > 66) {
				this.lastUiSet = now;
				this.previewTod.set(Math.floor(this.liveTod));
				this.effectClock.set(now / 1000);
			}
			if (this.playing()) this.rafId = requestAnimationFrame(step);
		};
		this.rafId = requestAnimationFrame(step);
		if (this.onDevice()) this.sendDevicePreview();
	}

	private pause(): void {
		this.playing.set(false);
		cancelAnimationFrame(this.rafId);
		this.previewTod.set(Math.floor(this.liveTod));
		if (this.onDevice()) this.sendDevicePreview();
	}

	toggleDevicePreview(on: boolean): void {
		this.onDevice.set(on);
		if (on) {
			if (!this.previewOn()) this.previewOn.set(true);
			this.sendDevicePreview();
		} else this.stopDevicePreview();
	}

	private sendDevicePreview(): void {
		const id = this.id();
		if (!id) return;
		const speed = this.playing() ? this.speed() : 0.0001;
		void this.store.patchState(id, { preview: { tod: Math.floor(this.liveTod), speed, timeoutS: 600 } }).catch(() => this.onDevice.set(false));
	}

	private stopDevicePreview(): void {
		const id = this.id();
		this.onDevice.set(false);
		if (id) void this.store.patchState(id, { preview: null }).catch(() => undefined);
	}

	jumpToNow(): void {
		const now = new Date();
		this.onTimelineTod(now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds());
	}

	heroSeed(v: DeviceView | undefined): number {
		return seedOf(v?.id ?? this.programId() ?? 'program');
	}
}
