import {
	ChangeDetectionStrategy,
	Component,
	DestroyRef,
	ElementRef,
	afterNextRender,
	computed,
	inject,
	input,
	viewChild,
} from '@angular/core';
import { emittedRgb } from '../core/color';
import type { Color, StripType } from '../core/shared';
import { TankRendererService, type TankRenderTarget } from './tank-renderer.service';
import { type Rgb, TankScene } from './tank-scene';
import { SettingsService } from '../core/settings.service';

/** One strip as the 3D view needs it. `color` is the strip's current logical color (StripState.current). */
export interface TankStrip {
	type: StripType;
	color: Color;
	lengthIn?: number;
	enabled?: boolean;
	/** Strip name, shown next to its light bar in hero quality. */
	label?: string;
}

/** Display easing time constant (s): server state arrives at ~4 Hz. */
const EASE_TAU = 0.25;

/**
 * Live 3D aquarium lit by its strips. All instances share one WebGL renderer
 * (TankRendererService); this component owns only a 2D canvas and a TankScene.
 */
@Component({
	selector: 'al-tank-view',
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `<canvas #cv></canvas>`,
	styles: `
		:host {
			display: block;
			position: relative;
			width: 100%;
			height: 100%;
			overflow: hidden;
			background: #03101c;
		}
		:host(.interactive) {
			cursor: grab;
			touch-action: pan-y;
		}
		:host(.dragging) {
			cursor: grabbing;
		}
		canvas {
			display: block;
			width: 100%;
			height: 100%;
		}
	`,
	host: {
		role: 'img',
		'[attr.aria-label]': 'label()',
		'[class.interactive]': 'interactive()',
		'(pointerdown)': 'onPointerDown($event)',
		'(pointermove)': 'onPointerMove($event)',
		'(pointerup)': 'onPointerUp($event)',
		'(pointercancel)': 'onPointerUp($event)',
	},
})
export class TankView {
	/** Strips front → back. */
	readonly strips = input.required<TankStrip[]>();
	/** If set, called every rendered frame; returns colors in the same order as `strips` (no easing). */
	readonly sampler = input<((nowMs: number) => Color[]) | null>(null);
	/** Layout seed (plants, rocks, fish) so each tank looks different. Read once at creation. */
	readonly seed = input(1);
	readonly quality = input<'card' | 'hero'>('card');
	/** Drag to rotate (hero view). */
	readonly interactive = input(false);
	/** Slow automatic camera orbit. null = follow the global setting (Settings → Auto-rotate 3D tanks). */
	readonly autoRotate = input<boolean | null>(null);
	private readonly settings = inject(SettingsService);

	protected readonly label = computed(() => {
		const n = this.strips().filter((s) => s.enabled !== false).length;
		return `3D aquarium preview lit by ${n} light strip${n === 1 ? '' : 's'}`;
	});

	private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
	private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
	private readonly renderer = inject(TankRendererService);
	private scene: TankScene | null = null;
	private shown: [number, number, number][] = [];
	private size = { w: 0, h: 0 };
	private drag: { id: number; x: number } | null = null;

	constructor() {
		let unregister: (() => void) | null = null;
		let ro: ResizeObserver | null = null;
		afterNextRender(() => {
			const canvas = this.canvasRef().nativeElement;
			this.scene = new TankScene(this.seed(), this.quality() === 'hero');
			const rect = this.host.getBoundingClientRect();
			this.size = { w: rect.width, h: rect.height };
			ro = new ResizeObserver((entries) => {
				const r = entries[0]?.contentRect;
				if (r) this.size = { w: r.width, h: r.height };
			});
			ro.observe(this.host);
			const target: TankRenderTarget = {
				host: this.host,
				canvas,
				quality: () => this.quality(),
				cssSize: () => this.size,
				frame: (now, dt, pw, ph) => this.frame(now, dt, pw, ph),
				fallback: (ctx, pw, ph) => this.drawFallback(ctx, pw, ph),
			};
			unregister = this.renderer.register(target);
		});
		inject(DestroyRef).onDestroy(() => {
			unregister?.();
			ro?.disconnect();
			this.scene?.dispose();
			this.scene = null;
		});
	}

	private targets(now: number): Rgb[] {
		const strips = this.strips();
		const sampled = this.sampler()?.(now) ?? null;
		return strips.map((s, i) => (s.enabled === false ? [0, 0, 0] : emittedRgb(s.type, sampled?.[i] ?? s.color)));
	}

	private frame(now: number, dt: number, pw: number, ph: number): { scene: TankScene['scene']; camera: TankScene['camera'] } {
		const scene = this.scene!;
		scene.autoRotate = this.autoRotate() ?? this.settings.settings().autoRotate;
		const strips = this.strips();
		scene.setLayout(strips.map((s) => ({ lengthIn: s.lengthIn ?? 48, enabled: s.enabled !== false, label: s.label })));
		scene.setAspect(pw / ph);
		const target = this.targets(now);
		const direct = !!this.sampler();
		const k = direct ? 1 : 1 - Math.exp(-dt / EASE_TAU);
		if (this.shown.length !== target.length) this.shown = target.map((t) => [t[0], t[1], t[2]]);
		for (let i = 0; i < target.length; i++) {
			const s = this.shown[i];
			for (let c = 0; c < 3; c++) s[c] += (target[i][c] - s[c]) * k;
		}
		scene.update(now / 1000, this.shown);
		return { scene: scene.scene, camera: scene.camera };
	}

	/** No WebGL: horizontal bands of the strip colors over a dark tank. */
	private drawFallback(ctx: CanvasRenderingContext2D, pw: number, ph: number): void {
		const t = this.targets(performance.now());
		ctx.fillStyle = '#03101c';
		ctx.fillRect(0, 0, pw, ph);
		t.forEach((c, i) => {
			const m = Math.max(1, c[0], c[1], c[2]);
			const g = ctx.createLinearGradient(0, 0, 0, ph);
			g.addColorStop(0, `rgba(${(255 * c[0]) / m},${(255 * c[1]) / m},${(255 * c[2]) / m},0.9)`);
			g.addColorStop(1, 'rgba(3,16,28,0)');
			ctx.fillStyle = g;
			const bw = pw / t.length;
			ctx.fillRect(i * bw, 0, bw, ph);
		});
	}

	protected onPointerDown(e: PointerEvent): void {
		if (!this.interactive() || e.button !== 0) return;
		this.drag = { id: e.pointerId, x: e.clientX };
		this.host.setPointerCapture(e.pointerId);
		this.host.classList.add('dragging');
	}

	protected onPointerMove(e: PointerEvent): void {
		if (!this.drag || e.pointerId !== this.drag.id || !this.scene) return;
		this.scene.yaw = Math.max(-1.4, Math.min(1.4, this.scene.yaw - (e.clientX - this.drag.x) * 0.006));
		this.drag.x = e.clientX;
	}

	protected onPointerUp(e: PointerEvent): void {
		if (!this.drag || e.pointerId !== this.drag.id) return;
		this.drag = null;
		this.host.classList.remove('dragging');
		if (this.host.hasPointerCapture(e.pointerId)) this.host.releasePointerCapture(e.pointerId);
	}
}
