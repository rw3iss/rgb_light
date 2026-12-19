import { Injectable } from '@angular/core';
import { ACESFilmicToneMapping, type Camera, type Scene, WebGLRenderer } from 'three';

export type TankQuality = 'card' | 'hero';

/** A view that wants frames from the shared renderer (implemented by TankView). */
export interface TankRenderTarget {
	/** Element watched for visibility. */
	readonly host: HTMLElement;
	/** 2D canvas the rendered image is copied into. */
	readonly canvas: HTMLCanvasElement;
	quality(): TankQuality;
	/** Current CSS size of the canvas (from a ResizeObserver; 0 = skip). */
	cssSize(): { w: number; h: number };
	/** Advance the view's animation and return what to draw at the given pixel size. */
	frame(nowMs: number, dtS: number, pxW: number, pxH: number): { scene: Scene; camera: Camera };
	/** Called instead of frame() when WebGL is unavailable. */
	fallback(ctx: CanvasRenderingContext2D, pxW: number, pxH: number): void;
}

interface Entry {
	ctx: CanvasRenderingContext2D | null;
	visible: boolean;
	lastMs: number;
}

/** Max device pixel ratio per quality, and a pixel cap for very large hero views. */
const DPR_CAP: Record<TankQuality, number> = { card: 1.5, hero: 2 };
const MAX_PIXELS = 2_600_000;

/**
 * ONE WebGLRenderer for every tank view in the app (browsers cap live WebGL contexts at ~16).
 * The renderer draws into an offscreen canvas; each view's region is rendered with
 * viewport/scissor in the bottom-left corner and copied into the view's own 2D canvas
 * with drawImage in the same task. Views off screen (IntersectionObserver) or in a hidden
 * tab are skipped; with many cards visible, cards drop to ~30 fps.
 */
@Injectable({ providedIn: 'root' })
export class TankRendererService {
	private renderer: WebGLRenderer | null = null;
	private glFailed = false;
	private bufW = 0;
	private bufH = 0;
	private readonly entries = new Map<TankRenderTarget, Entry>();
	private io: IntersectionObserver | null = null;
	private raf = 0;

	/** Start rendering a view. Returns an unregister function. */
	register(t: TankRenderTarget): () => void {
		const entry: Entry = { ctx: t.canvas.getContext('2d', { alpha: false }), visible: true, lastMs: performance.now() };
		this.entries.set(t, entry);
		this.observer()?.observe(t.host);
		this.start();
		return () => this.unregister(t);
	}

	/** True when WebGL could not be created (views draw a flat fallback). */
	get webglAvailable(): boolean {
		return !this.glFailed;
	}

	private unregister(t: TankRenderTarget): void {
		if (!this.entries.delete(t)) return;
		this.io?.unobserve(t.host);
		if (this.entries.size === 0) {
			cancelAnimationFrame(this.raf);
			this.raf = 0;
		}
	}

	private observer(): IntersectionObserver | null {
		if (this.io || typeof IntersectionObserver === 'undefined') return this.io;
		this.io = new IntersectionObserver(
			(list) => {
				for (const e of list) {
					for (const [t, entry] of this.entries) if (t.host === e.target) entry.visible = e.isIntersecting;
				}
			},
			{ rootMargin: '80px' },
		);
		return this.io;
	}

	private gl(): WebGLRenderer | null {
		if (this.renderer || this.glFailed) return this.renderer;
		try {
			const canvas = document.createElement('canvas');
			const r = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
			r.setPixelRatio(1);
			r.toneMapping = ACESFilmicToneMapping;
			r.toneMappingExposure = 1.15;
			r.autoClear = true;
			canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
			this.renderer = r;
		} catch {
			this.glFailed = true;
		}
		return this.renderer;
	}

	private start(): void {
		if (this.raf) return;
		const loop = (now: number) => {
			this.raf = requestAnimationFrame(loop);
			this.renderAll(now);
		};
		this.raf = requestAnimationFrame(loop);
	}

	private renderAll(now: number): void {
		if (typeof document !== 'undefined' && document.hidden) return;
		let visibleCards = 0;
		for (const [t, e] of this.entries) if (e.visible && t.quality() === 'card') visibleCards++;
		const throttleCards = visibleCards > 3;
		const r = this.gl();

		for (const [t, e] of this.entries) {
			if (!e.visible || !e.ctx) continue;
			const q = t.quality();
			if (q === 'card' && throttleCards && now - e.lastMs < 30) continue;
			const { w: cw, h: ch } = t.cssSize();
			if (cw < 2 || ch < 2) continue;
			let dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP[q]);
			if (cw * ch * dpr * dpr > MAX_PIXELS) dpr = Math.sqrt(MAX_PIXELS / (cw * ch));
			const pw = Math.max(1, Math.round(cw * dpr));
			const ph = Math.max(1, Math.round(ch * dpr));
			if (t.canvas.width !== pw || t.canvas.height !== ph) {
				t.canvas.width = pw;
				t.canvas.height = ph;
			}
			const dt = Math.min(0.1, Math.max(0, (now - e.lastMs) / 1000));
			e.lastMs = now;
			if (!r) {
				t.fallback(e.ctx, pw, ph);
				continue;
			}
			if (pw > this.bufW || ph > this.bufH) {
				this.bufW = Math.max(this.bufW, pw);
				this.bufH = Math.max(this.bufH, ph);
				r.setSize(this.bufW, this.bufH, false);
			}
			const { scene, camera } = t.frame(now, dt, pw, ph);
			r.setViewport(0, 0, pw, ph);
			r.setScissor(0, 0, pw, ph);
			r.setScissorTest(true);
			r.render(scene, camera);
			// GL origin is bottom-left; the canvas image origin is top-left.
			e.ctx.drawImage(r.domElement, 0, this.bufH - ph, pw, ph, 0, 0, pw, ph);
		}
	}
}
