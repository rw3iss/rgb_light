import { describe, expect, it } from 'vitest';
import { tankStrips } from './view-utils';
import type { DeviceView } from './models';

function view(power: boolean, master: number): DeviceView {
	return {
		id: 't',
		name: 't',
		url: '',
		source: 'sim',
		online: true,
		info: null,
		config: null,
		scenes: null,
		schedule: null,
		stateAt: 0,
		asleep: false,
		bleSeen: false,
		radioAt: 0,
		state: { power, master, strips: [{ id: 0, current: { r: 1, g: 0.5, b: 0, w: 0.2 }, target: { r: 1, g: 0.5, b: 0, w: 0.2 }, duty: [] }] } as unknown as DeviceView['state'],
	};
}

describe('tankStrips', () => {
	it('scales live colors by master', () => {
		expect(tankStrips(view(true, 0.5))[0].color).toMatchObject({ r: 0.5, g: 0.25, b: 0, w: 0.1 });
	});
	it('shows black when power is off', () => {
		expect(tankStrips(view(false, 1))[0].color).toMatchObject({ r: 0, g: 0, b: 0, w: 0 });
	});
});
