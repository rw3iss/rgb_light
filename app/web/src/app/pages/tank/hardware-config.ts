import { ChangeDetectionStrategy, Component, computed, effect, input, model, output, signal, untracked } from '@angular/core';
import { type DeviceConfig, MAX_STRIPS, type StripConfig, type StripType, estimateChannelCurrentA, makeStrip } from '../../core/shared';
import type { DeviceView } from '../../core/models';
import { applyOrder, byPosition, connectorLabel, moveInOrder } from '../../core/strip-order';
import { BOARD_FUSE_A, CHANNEL_LIMIT_A, channelLabel, loadReport } from './load';
import { measuredModuleV } from '../../core/drive';

const TYPES: StripType[] = ['white', 'rgb', 'rgbw', 'rgbww'];
const LENGTHS = [18, 24, 30, 36, 48];

/** Strip list + board settings editor with live worst-case load calculation. */
@Component({
	selector: 'al-hardware-config',
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './hardware-config.html',
	styleUrl: './hardware-config.scss',
})
export class HardwareConfig {
	readonly device = input<DeviceView | null>(null);
	readonly config = input.required<DeviceConfig>();
	readonly save = output<DeviceConfig>();
	readonly busy = input(false);

	protected readonly types = TYPES;
	protected readonly lengths = LENGTHS;
	protected readonly chLimit = CHANNEL_LIMIT_A;
	protected readonly fuse = BOARD_FUSE_A;
	protected readonly label = channelLabel;
	protected readonly maxStrips = MAX_STRIPS;

	/** Unsaved edits (null = none). Two-way so the timeline's strip reordering shares the same pending config. */
	readonly draft = model<DeviceConfig | null>(null);
	protected readonly conn = connectorLabel;
	protected readonly dragId = signal<number | null>(null);
	protected readonly dropId = signal<number | null>(null);
	protected readonly cfg = computed(() => this.draft() ?? this.config());
	protected readonly dirty = computed(() => this.draft() !== null && JSON.stringify(this.draft()) !== JSON.stringify(this.config()));
	protected readonly load = computed(() => loadReport(this.cfg(), measuredModuleV(this.device()?.state)));
	/** Rows front → back; `i` = index in cfg.strips (edit target), `load` = that strip's load. */
	protected readonly rows = computed(() => {
		const c = this.cfg();
		const l = this.load();
		return byPosition(c.strips).map((s) => {
			const i = c.strips.indexOf(s);
			return { s, i, load: l.strips[i] };
		});
	});
	protected readonly loadPct = computed(() => Math.min(100, (this.load().totalA / BOARD_FUSE_A) * 100));

	/** Present current draw per strip from the live duty (A). */
	protected readonly liveA = computed(() => {
		const st = this.device()?.state;
		const out = new Map<number, number>();
		if (!st) return out;
		for (const s of this.cfg().strips) {
			const duty = st.strips.find((x) => x.id === s.id)?.duty ?? [];
			out.set(s.id, duty.reduce((a, d, k) => a + d * (s.fullCurrentA[k] ?? 0), 0));
		}
		return out;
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

	private edit(fn: (c: DeviceConfig) => void): void {
		const c = structuredClone(this.cfg());
		fn(c);
		this.draft.set(c);
	}

	setBoard<K extends keyof DeviceConfig>(key: K, value: DeviceConfig[K]): void {
		this.edit((c) => (c[key] = value));
	}

	num(ev: Event): number {
		return Number((ev.target as HTMLInputElement).value);
	}

	setStrip(index: number, patch: Partial<StripConfig>): void {
		this.edit((c) => {
			const s = { ...c.strips[index], ...patch };
			if (patch.lengthIn !== undefined || patch.ledsPerIn !== undefined) {
				const a = estimateChannelCurrentA(s.lengthIn, s.ledsPerIn);
				s.fullCurrentA = s.channels.map(() => a);
			}
			c.strips[index] = s;
		});
	}

	setType(index: number, type: StripType): void {
		this.edit((c) => {
			const old = c.strips[index];
			const first = Math.floor((old.channels[0] ?? 0) / 4) * 4;
			const fresh = makeStrip(old.id, old.name, type, first, old.lengthIn, old.ledsPerIn);
			c.strips[index] = { ...fresh, enabled: old.enabled, maxDuty: old.maxDuty };
		});
	}

	setChannels(index: number, text: string): void {
		const chs = text
			.split(/[\s,]+/)
			.filter(Boolean)
			.map(Number)
			.filter((n) => Number.isInteger(n) && n >= 0 && n < 64);
		this.edit((c) => {
			const s = c.strips[index];
			s.channels = chs;
			const a = estimateChannelCurrentA(s.lengthIn, s.ledsPerIn);
			s.fullCurrentA = chs.map((_, k) => s.fullCurrentA[k] ?? a);
		});
	}

	setCurrent(index: number, k: number, a: number): void {
		this.edit((c) => (c.strips[index].fullCurrentA[k] = Math.max(0, a)));
	}

	move(id: number, delta: number): void {
		this.draft.set(applyOrder(this.cfg(), moveInOrder(this.cfg(), id, delta)));
	}

	onDragStart(e: DragEvent, id: number): void {
		this.dragId.set(id);
		e.dataTransfer?.setData('text/plain', String(id));
		if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
	}

	onDragOver(e: DragEvent, id: number): void {
		if (this.dragId() === null) return;
		e.preventDefault();
		this.dropId.set(id);
	}

	onDrop(e: DragEvent, id: number): void {
		e.preventDefault();
		const from = this.dragId();
		this.dragId.set(null);
		this.dropId.set(null);
		if (from === null || from === id) return;
		const ids = byPosition(this.cfg().strips)
			.map((s) => s.id)
			.filter((x) => x !== from);
		ids.splice(ids.indexOf(id), 0, from);
		this.draft.set(applyOrder(this.cfg(), ids));
	}

	onDragEnd(): void {
		this.dragId.set(null);
		this.dropId.set(null);
	}

	addStrip(): void {
		this.edit((c) => {
			const used = new Set(c.strips.flatMap((s) => s.channels));
			let first = 0;
			while ([0, 1, 2, 3].some((k) => used.has(first + k)) && first < 60) first += 4;
			const id = Math.max(-1, ...c.strips.map((s) => s.id)) + 1;
			c.strips.push({ ...makeStrip(id, `Strip ${id + 1}`, 'rgbw', first, 36, 1), position: c.strips.length });
		});
	}

	removeStrip(index: number): void {
		this.edit((c) => {
			c.strips.splice(index, 1);
			byPosition(c.strips).forEach((s, k) => (s.position = k));
		});
	}

	revert(): void {
		this.draft.set(null);
	}

	submit(): void {
		const d = this.draft();
		if (d) this.save.emit(d);
	}

	/** Called by the parent after a successful save. */
	saved(): void {
		this.draft.set(null);
	}

	fmtA(a: number): string {
		return a.toFixed(2);
	}
}
