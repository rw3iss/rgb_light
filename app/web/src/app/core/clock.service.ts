import { Injectable, signal } from '@angular/core';

/** 1 Hz wall clock signal for clocks and "time ago" readouts. */
@Injectable({ providedIn: 'root' })
export class ClockService {
	readonly now = signal(Date.now());
	constructor() {
		setInterval(() => this.now.set(Date.now()), 1000);
	}
}
