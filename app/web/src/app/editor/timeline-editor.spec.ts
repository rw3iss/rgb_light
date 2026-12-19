import { TestBed } from '@angular/core/testing';
import { defaultConfig, defaultSchedule, type Schedule } from '../core/shared';
import { TimelineEditor } from './timeline-editor';

describe('TimelineEditor', () => {
	beforeAll(() => {
		// jsdom has no 2D canvas; the editor skips painting when getContext returns null
		HTMLCanvasElement.prototype.getContext = (() => null) as unknown as HTMLCanvasElement['getContext'];
	});

	async function setup() {
		const fixture = TestBed.createComponent(TimelineEditor);
		fixture.componentRef.setInput('schedule', defaultSchedule());
		fixture.componentRef.setInput('config', defaultConfig());
		fixture.componentRef.setInput('tod', 6 * 3600);
		await fixture.whenStable();
		return fixture;
	}

	it('renders one row per enabled strip with keyframe handles', async () => {
		const f = await setup();
		const el: HTMLElement = f.nativeElement;
		expect(el.querySelectorAll('.tl-grad').length).toBe(4);
		const keys = el.querySelectorAll('.tl-key');
		const total = defaultSchedule().timelines.reduce((n, t) => n + t.keys.length, 0);
		expect(keys.length).toBe(total);
		expect(keys[0].getAttribute('aria-label')).toContain('White key at 00:00');
		expect(el.querySelectorAll('.tl-band').length).toBe(3); // 10-16 + wrapping 21-06 (2 segments)
	});

	it('moves the focused key with arrow keys and removes it with Delete', async () => {
		const f = await setup();
		const el: HTMLElement = f.nativeElement;
		const key = el.querySelector<HTMLButtonElement>('[data-key="1-1"]')!;
		key.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
		await f.whenStable();
		const s: Schedule = f.componentInstance.schedule();
		expect(s.timelines[1].keys[1].t).toBe(6.5 * 3600 + 300);
		const n = s.timelines[1].keys.length;
		el.querySelector<HTMLButtonElement>('[data-key="1-1"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }));
		await f.whenStable();
		expect(f.componentInstance.schedule().timelines[1].keys.length).toBe(n - 1);
	});

	it('adds a key at the playhead and an effect window', async () => {
		const f = await setup();
		const el: HTMLElement = f.nativeElement;
		const buttons = [...el.querySelectorAll<HTMLButtonElement>('.tl-head button')];
		buttons.find((b) => b.textContent!.includes('Key at playhead'))!.click();
		await f.whenStable();
		expect(f.componentInstance.schedule().timelines[0].keys.some((k) => k.t === 6 * 3600)).toBe(true);
		expect(el.querySelector('al-key-inspector')).toBeTruthy();
		buttons.find((b) => b.textContent!.includes('Effect window'))!.click();
		await f.whenStable();
		expect(f.componentInstance.schedule().effects.length).toBe(3);
		expect(el.querySelector('al-window-inspector')).toBeTruthy();
	});
});
