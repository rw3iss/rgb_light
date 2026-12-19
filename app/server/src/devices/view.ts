/**
 * UI view aggregation -> device subscription policy (docs/PROTOCOL.md "Local server API", WS /ws).
 * - tank page open in a visible UI: hz 4 + awake:true (and the server wakes the tank if asleep)
 * - everything else (other tanks, hidden UIs, no UI): hz 0 = the device pushes state only after changes
 * Devices without info.radio (old firmware) get no subscribe at all and keep their default rate.
 */
import type { DeviceInfo, LocalClientMsg } from '@aqualight/shared';

export const LIVE_HZ = 4;
const MAX_OPEN = 64;
const MAX_ID = 64;

export interface ViewState {
	/** At least one UI is visible. */
	visible: boolean;
	/** Device ids whose tank page is open in a visible UI. */
	open: ReadonlySet<string>;
}

export interface ClientView {
	visible: boolean;
	open: string[];
}

export interface Subscription {
	hz: number;
	awake: boolean;
}

export const NO_VIEW: ViewState = { visible: false, open: new Set() };

/** Validate a UI -> server message; returns the view, or null if it is not a valid `view` message. */
export function parseViewMsg(v: unknown): ClientView | null {
	const o = v as Partial<Extract<LocalClientMsg, { type: 'view' }>> | null;
	if (!o || typeof o !== 'object' || o.type !== 'view' || typeof o.visible !== 'boolean' || !Array.isArray(o.open)) return null;
	if (o.open.length > MAX_OPEN || !o.open.every((id) => typeof id === 'string' && id.length > 0 && id.length <= MAX_ID)) return null;
	return { visible: o.visible, open: [...new Set(o.open)] };
}

/** Combine every UI client's view: visible if any is; open = union of the open pages of visible clients. */
export function aggregateViews(views: Iterable<ClientView>): ViewState {
	let visible = false;
	const open = new Set<string>();
	for (const v of views) {
		if (!v.visible) continue;
		visible = true;
		for (const id of v.open) open.add(id);
	}
	return { visible, open };
}

export function sameView(a: ViewState, b: ViewState): boolean {
	return a.visible === b.visible && a.open.size === b.open.size && [...a.open].every((id) => b.open.has(id));
}

/** Subscription for one device under `view`; null = old firmware (no radio policy): send nothing. */
export function subscriptionFor(id: string, info: DeviceInfo | null | undefined, view: ViewState): Subscription | null {
	if (!info?.radio) return null;
	return view.visible && view.open.has(id) ? { hz: LIVE_HZ, awake: true } : { hz: 0, awake: false };
}
