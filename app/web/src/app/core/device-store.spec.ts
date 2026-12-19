import { TestBed } from '@angular/core/testing';
import { DemoSimulator } from './demo-simulator.service';
import { DeviceStore, HOLD_MS, mergePatch } from './device-store.service';

describe('DeviceStore patch path', () => {
	let store: DeviceStore;
	let demo: DemoSimulator;

	beforeEach(() => {
		localStorage.clear();
		TestBed.configureTestingModule({});
		store = TestBed.inject(DeviceStore);
		demo = TestBed.inject(DemoSimulator);
		demo.start();
		store.setKnown(demo.devices(), 'demo');
	});
	afterEach(() => {
		demo.stop();
		vi.restoreAllMocks();
	});

	it('demo: a static color patch switches to static mode and lights the strip', async () => {
		await store.patchState('demo-reef', { static: [{ strip: 1, c: { r: 1, g: 0, b: 0, w: 0, ww: 0 }, i: 1 }] });
		const st = store.device('demo-reef')!.state!;
		expect(st.mode).toBe('static');
		expect(st.lastChange).toBe('app');
		expect(st.strips.find((s) => s.id === 1)!.target).toMatchObject({ r: 1, g: 0, b: 0 });
	});

	it('demo: power and master reach the engine', async () => {
		await store.patchState('demo-reef', { master: 0.3 });
		await store.patchState('demo-reef', { power: false });
		const st = store.device('demo-reef')!.state!;
		expect(st.master).toBe(0.3);
		expect(st.power).toBe(false);
	});

	it('keeps the user value when a stale state arrives within the hold window', async () => {
		const stale = structuredClone(store.device('demo-reef')!.state!);
		await store.patchState('demo-reef', { master: 0.2 });
		const t0 = Date.now();
		store.setState('demo-reef', { ...stale, master: 1 }, t0 + 100);
		expect(store.device('demo-reef')!.state!.master).toBe(0.2);
		store.setState('demo-reef', { ...stale, master: 1 }, t0 + HOLD_MS + 50);
		expect(store.device('demo-reef')!.state!.master).toBe(1);
	});

	it('http: POSTs the patch to the server proxy and applies the reply', async () => {
		const reply = { ...structuredClone(store.device('demo-reef')!.state!), mode: 'static', master: 0.5 };
		const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify(reply), { status: 200 }));
		store.setKnown([{ id: 'al-1', name: 'Real', url: 'http://10.0.0.5', source: 'mdns', online: true, lastSeen: 0, info: null }]);
		await store.patchState('al-1', { master: 0.5 });
		const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
		expect(url).toBe('/api/devices/al-1/api/state');
		expect(init.method).toBe('POST');
		expect(JSON.parse(String(init.body))).toEqual({ master: 0.5 });
		expect(store.device('al-1')!.state!.master).toBe(0.5);
	});
});

describe('mergePatch', () => {
	it('merges static entries per strip and lets an explicit mode drop a pending scene', () => {
		const m = mergePatch({ static: [{ strip: 0, c: { r: 1, g: 0, b: 0, w: 0 }, i: 1 }] }, { static: [{ strip: 1, c: { r: 0, g: 1, b: 0, w: 0 }, i: 1 }] });
		expect(m.static?.map((s) => s.strip)).toEqual([0, 1]);
		expect(mergePatch({ scene: 2 }, { mode: 'schedule' })).toEqual({ mode: 'schedule' });
	});
});
