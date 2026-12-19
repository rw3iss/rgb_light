import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { DeviceStore } from '../../core/device-store.service';
import type { DeviceView } from '../../core/models';
import { BLACK, type DeviceConfig, EFFECT_NONE, MAX_SCENES, type Scene } from '../../core/shared';
import type { PanelButton } from '../../core/transport/device-transport';
import { cssColor, roundColor } from '../../core/color';
import { byPosition } from '../../core/strip-order';
import { SCENES } from '../../library/presets';
import { presetToScene } from '../../library/adapt';

const LONG_MS = 1500;
const NAME_MAX = 24;

/**
 * Front panel: the ≤ 8 scenes the enclosure's MODE button steps through (edit, reorder,
 * publish = PUT scenes) and, for simulated tanks, a virtual 4-button panel.
 */
@Component({
	selector: 'al-panel-tab',
	changeDetection: ChangeDetectionStrategy.OnPush,
	templateUrl: './panel-tab.html',
	styleUrl: './panel-tab.scss',
})
export class PanelTab {
	private readonly store = inject(DeviceStore);
	readonly device = input.required<DeviceView>();
	readonly config = input.required<DeviceConfig>();

	protected readonly max = MAX_SCENES;
	protected readonly nameMax = NAME_MAX;
	protected readonly library = SCENES;
	protected readonly buttons: { id: PanelButton; label: string; hint: string }[] = [
		{ id: 'power', label: 'POWER', hint: 'Short: on / off. Hold 1.5 s: all off + mode off' },
		{ id: 'mode', label: 'MODE', hint: 'Short: Schedule → Scene 1 … N → Schedule. Hold 1.5 s: effects on / off' },
		{ id: 'up', label: 'UP', hint: 'Master +10 % (hold: +2 %)' },
		{ id: 'down', label: 'DOWN', hint: 'Master −10 % (hold: −2 %)' },
	];

	protected readonly published = computed(() => this.device().scenes ?? []);
	protected readonly draft = signal<Scene[] | null>(null);
	protected readonly list = computed(() => this.draft() ?? this.published());
	protected readonly dirty = computed(() => this.draft() !== null && JSON.stringify(this.draft()) !== JSON.stringify(this.published()));
	protected readonly busy = signal(false);
	protected readonly virtual = computed(() => this.store.hasVirtualPanel(this.device().id));
	protected readonly pressed = signal<PanelButton | null>(null);
	protected readonly lastPress = signal<string | null>(null);
	private downAt = 0;

	constructor() {
		// New scenes from the device reset an unchanged draft.
		effect(() => {
			this.published();
			untracked(() => {
				if (!this.dirty()) this.draft.set(null);
			});
		});
	}

	protected swatches(sc: Scene): string[] {
		return byPosition(this.config().strips.filter((s) => s.enabled)).map((s) => {
			const x = sc.strips.find((y) => y.strip === s.id);
			return x ? cssColor(s.type, { ...x.c, r: x.c.r * x.i, g: x.c.g * x.i, b: x.c.b * x.i, w: x.c.w * x.i, ww: (x.c.ww ?? 0) * x.i }) : '#000';
		});
	}

	private edit(fn: (l: Scene[]) => Scene[]): void {
		this.draft.set(fn(structuredClone(this.list())));
	}

	addFromLibrary(ev: Event): void {
		const sel = ev.target as HTMLSelectElement;
		const p = SCENES.find((x) => x.id === sel.value);
		sel.value = '';
		if (p) this.edit((l) => [...l, presetToScene(p, this.config())].slice(0, MAX_SCENES));
	}

	/** Current static colors (or what the strips show now) as a scene. */
	addCurrent(): void {
		const st = this.device().state;
		const strips = this.config()
			.strips.filter((s) => s.enabled)
			.map((s) => {
				const hit = st?.static.find((x) => x.strip === s.id);
				if (hit && st?.mode === 'static') return { ...hit };
				const cur = st?.strips.find((x) => x.id === s.id)?.target ?? BLACK;
				const m = Math.max(cur.r, cur.g, cur.b, cur.w, cur.ww ?? 0);
				return m > 0
					? { strip: s.id, c: roundColor({ r: cur.r / m, g: cur.g / m, b: cur.b / m, w: cur.w / m, ww: (cur.ww ?? 0) / m }), i: Math.round(m * 1e4) / 1e4 }
					: { strip: s.id, c: { ...BLACK }, i: 0 };
			});
		const effect = st?.mode === 'static' ? (st.staticEffect ?? EFFECT_NONE) : EFFECT_NONE;
		this.edit((l) => [...l, { name: `Scene ${l.length + 1}`, strips, effect: { ...effect } }].slice(0, MAX_SCENES));
	}

	rename(i: number, name: string): void {
		this.edit((l) => {
			l[i].name = name.trim().slice(0, NAME_MAX) || `Scene ${i + 1}`;
			return l;
		});
	}

	move(i: number, delta: number): void {
		this.edit((l) => {
			const j = i + delta;
			if (j < 0 || j >= l.length) return l;
			const [x] = l.splice(i, 1);
			l.splice(j, 0, x);
			return l;
		});
	}

	remove(i: number): void {
		this.edit((l) => l.filter((_, k) => k !== i));
	}

	revert(): void {
		this.draft.set(null);
	}

	async publish(): Promise<void> {
		const d = this.draft();
		if (!d) return;
		this.busy.set(true);
		try {
			await this.store.putScenes(this.device().id, d);
			this.draft.set(null);
		} catch {
			/* toast */
		} finally {
			this.busy.set(false);
		}
	}

	show(i: number): void {
		void this.store.patchState(this.device().id, { scene: i }).catch(() => undefined);
	}

	// ---- virtual panel: short press = click, hold >= 1.5 s = long press
	down(b: PanelButton, ev: PointerEvent): void {
		try {
			(ev.currentTarget as HTMLElement).setPointerCapture(ev.pointerId);
		} catch {
			/* synthetic / already released pointer */
		}
		this.downAt = performance.now();
		this.pressed.set(b);
	}

	up(b: PanelButton): void {
		if (this.pressed() !== b) return;
		this.pressed.set(null);
		this.press(b, performance.now() - this.downAt >= LONG_MS);
	}

	cancel(): void {
		this.pressed.set(null);
	}

	/** Keyboard: Enter / Space = short press, Shift+Enter = long press. */
	key(b: PanelButton, ev: KeyboardEvent): void {
		if (ev.key !== 'Enter' && ev.key !== ' ') return;
		ev.preventDefault();
		this.press(b, ev.shiftKey);
	}

	private press(b: PanelButton, long: boolean): void {
		this.lastPress.set(`${b.toUpperCase()}${long ? ' (long)' : ''}`);
		void this.store.pressButton(this.device().id, b, long).catch(() => undefined);
	}
}
