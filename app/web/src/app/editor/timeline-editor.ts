import {
	ChangeDetectionStrategy,
	Component,
	ElementRef,
	afterRenderEffect,
	computed,
	inject,
	input,
	model,
	output,
	signal,
	viewChildren,
} from '@angular/core';
import { cssColor } from '../core/color';
import { byPosition, connectorLabel } from '../core/strip-order';
import {
	DAY,
	previewAt,
	sampleTimeline,
	type DeviceConfig,
	type EffectType,
	type EffectWindow,
	type Keyframe,
	type Schedule,
	type StripConfig,
} from '../core/shared';
import { KeyInspector } from './key-inspector';
import {
	addKey,
	addWindow,
	ensureTimelines,
	formatTod,
	moveKey,
	removeKey,
	removeWindow,
	resizeWindow,
	setColorAt,
	updateKey,
	updateWindow,
	windowSegments,
	type KeyPatch,
	type WindowPatch,
} from './keyframe-ops';
import { WindowInspector } from './window-inspector';

type Selection = { kind: 'key'; strip: number; index: number } | { kind: 'win'; index: number } | null;

interface Drag {
	kind: 'key' | 'move' | 'from' | 'to' | 'ruler';
	pointerId: number;
	rect: DOMRect;
	startX: number;
	startY: number;
	started: boolean;
	axis: 'x' | 'y' | 'free' | null;
	strip?: number;
	index?: number;
	orig?: { from: number; to: number };
}

const SAMPLES = 288; // one per 5 min
const CANVAS_H = 56;
const SNAP = 300;
const FINE = 60;
const HOURS = Array.from({ length: 25 }, (_, h) => h);

export const EFFECT_COLORS: Record<EffectType, string> = {
	none: '#5f8196',
	shimmer: '#7fc8ff',
	caustics: '#38d6c9',
	clouds: '#a9b8c8',
	storm: '#b28bff',
	breathe: '#6fe0a8',
	hueDrift: '#ff9ad5',
	twinkle: '#ffe27a',
};

/**
 * 24 h timeline editor: per-strip gradient + draggable keyframes (x = time, y = intensity),
 * effect windows as draggable bands, a playhead, and an inspector for the selection.
 *
 *   <al-timeline-editor [(schedule)]="draft" [config]="cfg" [(tod)]="tod" [tSec]="clock" />
 */
@Component({
	selector: 'al-timeline-editor',
	imports: [KeyInspector, WindowInspector],
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './timeline-editor.html',
	styleUrl: './timeline-editor.scss',
	host: {
		'(keydown.escape)': 'selection.set(null)',
		'(pointermove)': 'onPointerMove($event)',
		'(pointerup)': 'onPointerUp($event)',
		'(pointercancel)': 'onPointerUp($event)',
	},
})
export class TimelineEditor {
	readonly schedule = model.required<Schedule>();
	readonly config = input.required<DeviceConfig>();
	readonly tod = model<number>(43200);
	/** Effect clock (s) used when "Show effects" is on. */
	readonly tSec = input(0);

	protected readonly hours = HOURS;
	protected readonly day = DAY;
	protected readonly selection = signal<Selection>(null);
	protected readonly showFx = signal(false);
	protected readonly fmt = formatTod;
	protected readonly fxColors = EFFECT_COLORS;

	private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
	private readonly canvases = viewChildren<ElementRef<HTMLCanvasElement>>('grad');
	private drag: Drag | null = null;

	/** New front→back order of the (enabled) strip ids after a drag / move; the parent rewrites StripConfig.position. */
	readonly reorder = output<number[]>();
	protected readonly conn = connectorLabel;
	protected readonly dragStrip = signal<number | null>(null);
	protected readonly dropStrip = signal<number | null>(null);

	/** Enabled strips, front → back by position. */
	protected readonly strips = computed(() => byPosition(this.config().strips.filter((s) => s.enabled)));

	protected moveStrip(id: number, delta: number): void {
		const ids = this.strips().map((s) => s.id);
		const i = ids.indexOf(id);
		const j = i + delta;
		if (i < 0 || j < 0 || j >= ids.length) return;
		ids.splice(i, 1);
		ids.splice(j, 0, id);
		this.reorder.emit(ids);
	}

	protected onRowDragStart(e: DragEvent, id: number): void {
		this.dragStrip.set(id);
		e.dataTransfer?.setData('text/plain', String(id));
		if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
	}

	protected onRowDragOver(e: DragEvent, id: number): void {
		if (this.dragStrip() === null) return;
		e.preventDefault();
		this.dropStrip.set(id);
	}

	protected onRowDrop(e: DragEvent, id: number): void {
		e.preventDefault();
		const from = this.dragStrip();
		this.dragStrip.set(null);
		this.dropStrip.set(null);
		if (from === null || from === id) return;
		const ids = this.strips().map((s) => s.id).filter((x) => x !== from);
		ids.splice(ids.indexOf(id), 0, from);
		this.reorder.emit(ids);
	}

	protected onRowDragEnd(): void {
		this.dragStrip.set(null);
		this.dropStrip.set(null);
	}

	/** Schedule with a timeline for every enabled strip (display only; edits go through ops). */
	protected readonly view = computed(() => ensureTimelines(this.schedule(), this.config()));

	protected readonly rows = computed(() => {
		const v = this.view();
		return this.strips().map((s) => ({ strip: s, keys: v.timelines.find((t) => t.strip === s.id)?.keys ?? [] }));
	});

	protected readonly windows = computed(() =>
		this.schedule().effects.map((w, index) => ({
			w,
			index,
			segs: windowSegments(w).map(([a, b]) => ({ left: (a / DAY) * 100, width: ((b - a) / DAY) * 100 })),
			label: `${w.effect.type} · ${formatTod(w.from)}–${formatTod(w.to)}`,
		})),
	);

	protected readonly selectedKey = computed(() => {
		const sel = this.selection();
		if (sel?.kind !== 'key') return null;
		const row = this.rows().find((r) => r.strip.id === sel.strip);
		const key = row?.keys[sel.index];
		return row && key ? { strip: row.strip, key, index: sel.index, count: row.keys.length } : null;
	});

	protected readonly selectedWin = computed(() => {
		const sel = this.selection();
		if (sel?.kind !== 'win') return null;
		const w = this.schedule().effects[sel.index];
		return w ? { w, index: sel.index } : null;
	});

	constructor() {
		afterRenderEffect(() => {
			const view = this.view();
			const strips = this.strips();
			const fx = this.showFx();
			const tSec = fx ? this.tSec() : 0;
			for (const ref of this.canvases()) {
				const cv = ref.nativeElement;
				const strip = strips.find((s) => s.id === +(cv.dataset['strip'] ?? -1));
				if (strip) this.paint(cv, view, strip, fx, tSec);
			}
		});
	}

	// ---------------------------------------------------------------- rendering
	private paint(cv: HTMLCanvasElement, s: Schedule, strip: StripConfig, fx: boolean, tSec: number): void {
		const ctx = cv.getContext('2d');
		if (!ctx) return;
		const w = cv.width;
		const h = cv.height;
		const col = w / SAMPLES;
		const keys = s.timelines.find((t) => t.strip === strip.id)?.keys ?? [];
		for (let n = 0; n < SAMPLES; n++) {
			const t = (n + 0.5) * (DAY / SAMPLES);
			const c = fx ? previewAt(s, strip.id, t, tSec) : sampleTimeline(keys, t);
			ctx.fillStyle = cssColor(strip.type, c);
			ctx.fillRect(Math.floor(n * col), 0, Math.ceil(col) + 1, h);
		}
		// intensity curve: interpolate i with the same eases by sampling unit-color keys
		const unit = keys.map((k) => ({ ...k, c: { r: 1, g: 0, b: 0, w: 0, ww: 0 } }));
		ctx.beginPath();
		for (let n = 0; n <= SAMPLES; n++) {
			const y = (1 - sampleTimeline(unit, (n / SAMPLES) * DAY).r) * (h - 6) + 3;
			if (n === 0) ctx.moveTo(0, y);
			else ctx.lineTo(n * col, y);
		}
		ctx.strokeStyle = 'rgba(255,255,255,0.75)';
		ctx.lineWidth = 1.5;
		ctx.shadowColor = 'rgba(0,0,0,0.6)';
		ctx.shadowBlur = 3;
		ctx.stroke();
		ctx.shadowBlur = 0;
	}

	protected keyLeft(k: Keyframe): number {
		return (k.t / DAY) * 100;
	}
	protected keyTop(k: Keyframe): number {
		return (1 - k.i) * 100;
	}
	protected keyColor(strip: StripConfig, k: Keyframe): string {
		return cssColor(strip.type, k.c);
	}
	protected isSelKey(strip: number, index: number): boolean {
		const s = this.selection();
		return s?.kind === 'key' && s.strip === strip && s.index === index;
	}
	protected isSelWin(index: number): boolean {
		const s = this.selection();
		return s?.kind === 'win' && s.index === index;
	}
	protected keyAria(strip: StripConfig, k: Keyframe): string {
		return `${strip.name} key at ${formatTod(k.t)}, intensity ${Math.round(k.i * 100)} %`;
	}

	// ---------------------------------------------------------------- edits
	private commit(s: Schedule): void {
		this.schedule.set(s);
	}

	/** Base for edits: the schedule with timelines ensured, so new strips are editable. */
	private base(): Schedule {
		return this.view();
	}

	protected addKeyAtPlayhead(): void {
		const sel = this.selection();
		const strip = sel?.kind === 'key' ? sel.strip : this.strips()[0]?.id;
		if (strip === undefined) return;
		const r = addKey(this.base(), strip, this.tod());
		if (r.index >= 0) {
			this.commit(r.schedule);
			this.selection.set({ kind: 'key', strip, index: r.index });
		}
	}

	protected onTrackDblClick(e: MouseEvent, strip: number): void {
		if ((e.target as HTMLElement).closest('.tl-key')) return;
		const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
		const r = addKey(this.base(), strip, this.xToT(e.clientX, rect, e.shiftKey));
		if (r.index >= 0) {
			this.commit(r.schedule);
			this.selection.set({ kind: 'key', strip, index: r.index });
		}
	}

	protected patchKey(p: KeyPatch): void {
		const k = this.selectedKey();
		if (!k) return;
		const r = updateKey(this.base(), k.strip.id, k.index, p);
		this.commit(r.schedule);
		if (r.index !== k.index) this.selection.set({ kind: 'key', strip: k.strip.id, index: r.index });
	}

	protected removeSelectedKey(): void {
		const k = this.selectedKey();
		if (!k || k.count <= 1) return;
		this.commit(removeKey(this.base(), k.strip.id, k.index));
		this.selection.set({ kind: 'key', strip: k.strip.id, index: Math.max(0, k.index - 1) });
	}

	protected copyKeyToAll(): void {
		const k = this.selectedKey();
		if (!k) return;
		this.commit(setColorAt(this.base(), this.strips().map((s) => s.id), k.key.t, k.key.c, k.key.i));
	}

	protected addEffectWindow(): void {
		const t = this.tod();
		const r = addWindow(this.schedule(), t - 3600, t + 3600);
		if (r.index >= 0) {
			this.commit(r.schedule);
			this.selection.set({ kind: 'win', index: r.index });
		}
	}

	protected patchWin(p: WindowPatch): void {
		const w = this.selectedWin();
		if (w) this.commit(updateWindow(this.schedule(), w.index, p));
	}

	protected removeSelectedWin(): void {
		const w = this.selectedWin();
		if (!w) return;
		this.commit(removeWindow(this.schedule(), w.index));
		this.selection.set(null);
	}

	// ---------------------------------------------------------------- keyboard
	protected onKeyKeydown(e: KeyboardEvent, strip: number, index: number): void {
		const sel = { kind: 'key' as const, strip, index };
		const step = e.shiftKey ? FINE : SNAP;
		const keys = this.rows().find((r) => r.strip.id === strip)?.keys ?? [];
		const k = keys[index];
		if (!k) return;
		let r: { schedule: Schedule; index: number } | null = null;
		switch (e.key) {
			case 'ArrowLeft':
			case 'ArrowRight':
				r = moveKey(this.base(), strip, index, k.t + (e.key === 'ArrowLeft' ? -step : step));
				break;
			case 'ArrowUp':
			case 'ArrowDown':
				r = updateKey(this.base(), strip, index, { i: k.i + (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 0.01 : 0.05) });
				break;
			case 'Delete':
			case 'Backspace':
				if (keys.length <= 1) return;
				this.selection.set(sel);
				this.removeSelectedKey();
				e.preventDefault();
				this.refocus(strip, Math.max(0, index - 1));
				return;
			case 'Enter':
			case ' ':
				this.selection.set(sel);
				e.preventDefault();
				return;
			default:
				return;
		}
		e.preventDefault();
		this.commit(r.schedule);
		this.selection.set({ kind: 'key', strip, index: r.index });
		this.tod.set(this.rows().find((x) => x.strip.id === strip)?.keys[r.index]?.t ?? this.tod());
		this.refocus(strip, r.index);
	}

	private refocus(strip: number, index: number): void {
		setTimeout(() =>
			this.host.nativeElement.querySelector<HTMLElement>(`[data-key="${strip}-${index}"]`)?.focus(),
		);
	}

	// ---------------------------------------------------------------- pointer drags
	private xToT(clientX: number, rect: DOMRect, fine: boolean): number {
		const f = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
		const step = fine ? FINE : SNAP;
		return Math.min(DAY - 1, Math.round((f * DAY) / step) * step);
	}

	private begin(e: PointerEvent, d: Omit<Drag, 'pointerId' | 'startX' | 'startY' | 'started' | 'axis'>): void {
		if (e.button !== 0) return;
		e.preventDefault();
		e.stopPropagation();
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		this.drag = { ...d, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, started: false, axis: null };
	}

	protected onKeyDown(e: PointerEvent, strip: number, index: number): void {
		const track = (e.currentTarget as HTMLElement).closest('.tl-track') as HTMLElement;
		this.selection.set({ kind: 'key', strip, index });
		(e.currentTarget as HTMLElement).focus();
		this.begin(e, { kind: 'key', rect: track.getBoundingClientRect(), strip, index });
	}

	protected onBandDown(e: PointerEvent, index: number, kind: 'move' | 'from' | 'to'): void {
		const lane = (e.currentTarget as HTMLElement).closest('.tl-track') as HTMLElement;
		const w = this.schedule().effects[index];
		this.selection.set({ kind: 'win', index });
		this.begin(e, { kind, rect: lane.getBoundingClientRect(), index, orig: { from: w.from, to: w.to } });
	}

	protected onRulerDown(e: PointerEvent): void {
		const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
		this.begin(e, { kind: 'ruler', rect });
		this.tod.set(this.xToT(e.clientX, rect, true));
	}

	protected onPointerMove(e: PointerEvent): void {
		const d = this.drag;
		if (!d || e.pointerId !== d.pointerId) return;
		const dx = e.clientX - d.startX;
		const dy = e.clientY - d.startY;
		if (!d.started) {
			if (Math.hypot(dx, dy) < 3) return;
			d.started = true;
			d.axis = e.ctrlKey || e.metaKey ? 'free' : Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
		}
		switch (d.kind) {
			case 'ruler':
				this.tod.set(this.xToT(e.clientX, d.rect, true));
				break;
			case 'key': {
				const strip = d.strip!;
				let s = this.base();
				let index = d.index!;
				if (d.axis !== 'y') {
					const r = moveKey(s, strip, index, this.xToT(e.clientX, d.rect, e.shiftKey));
					s = r.schedule;
					index = r.index;
				}
				if (d.axis !== 'x') {
					const i = 1 - (e.clientY - d.rect.top) / d.rect.height;
					s = updateKey(s, strip, index, { i: Math.round(Math.min(1, Math.max(0, i)) * 100) / 100 }).schedule;
				}
				d.index = index;
				this.commit(s);
				this.selection.set({ kind: 'key', strip, index });
				break;
			}
			case 'move': {
				const step = e.shiftKey ? FINE : SNAP;
				const delta = Math.round(((dx / d.rect.width) * DAY) / step) * step;
				this.commit(updateWindow(this.schedule(), d.index!, { from: d.orig!.from + delta, to: d.orig!.to + delta }));
				break;
			}
			case 'from':
			case 'to':
				this.commit(resizeWindow(this.schedule(), d.index!, d.kind, this.xToT(e.clientX, d.rect, e.shiftKey)));
				break;
		}
	}

	protected onPointerUp(e: PointerEvent): void {
		if (this.drag && e.pointerId === this.drag.pointerId) this.drag = null;
	}

	protected onBandKeydown(e: KeyboardEvent, index: number): void {
		const step = (e.shiftKey ? FINE : SNAP) * (e.key === 'ArrowLeft' ? -1 : 1);
		if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
			const w = this.schedule().effects[index];
			this.commit(updateWindow(this.schedule(), index, { from: w.from + step, to: w.to + step }));
			e.preventDefault();
		} else if (e.key === 'Delete' || e.key === 'Backspace') {
			this.selection.set({ kind: 'win', index });
			this.removeSelectedWin();
			e.preventDefault();
		} else if (e.key === 'Enter' || e.key === ' ') {
			this.selection.set({ kind: 'win', index });
			e.preventDefault();
		}
	}

	protected windowTitle(w: EffectWindow): string {
		return w.from === w.to ? `${w.effect.type} · all day` : `${w.effect.type} · ${formatTod(w.from)}–${formatTod(w.to)}`;
	}

	protected readonly canvasW = SAMPLES * 2;
	protected readonly canvasH = CANVAS_H;
}
