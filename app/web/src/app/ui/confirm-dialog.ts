import { ChangeDetectionStrategy, Component, ElementRef, Injectable, effect, inject, signal, viewChild } from '@angular/core';

export interface ConfirmRequest {
	title: string;
	message: string;
	/** Text of the confirm button. Default "OK". */
	confirmLabel?: string;
	/** Text of the cancel button. Default "Cancel". */
	cancelLabel?: string;
	/** Red confirm button (delete / replace). */
	danger?: boolean;
}

/**
 * App-wide confirmation modal (replaces window.confirm). `ask()` resolves true on confirm,
 * false on cancel / Esc / backdrop click. One request at a time; a new one cancels the open one.
 * <al-confirm-host> in the app shell renders it.
 */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
	readonly current = signal<(ConfirmRequest & { resolve: (ok: boolean) => void }) | null>(null);

	ask(req: ConfirmRequest): Promise<boolean> {
		this.current()?.resolve(false);
		return new Promise((resolve) => this.current.set({ ...req, resolve }));
	}

	close(ok: boolean): void {
		const c = this.current();
		if (!c) return;
		this.current.set(null);
		c.resolve(ok);
	}
}

@Component({
	selector: 'al-confirm-host',
	changeDetection: ChangeDetectionStrategy.OnPush,
	template: `
		<dialog #dlg aria-labelledby="al-confirm-title" aria-describedby="al-confirm-msg" (cancel)="$event.preventDefault(); svc.close(false)" (click)="onBackdrop($event)">
			@if (svc.current(); as c) {
				<form method="dialog" class="box" (submit)="$event.preventDefault(); svc.close(true)">
					<h2 id="al-confirm-title">{{ c.title }}</h2>
					<p id="al-confirm-msg" class="dim">{{ c.message }}</p>
					<div class="row actions">
						<span class="spacer"></span>
						<button class="btn" type="button" (click)="svc.close(false)">{{ c.cancelLabel || 'Cancel' }}</button>
						<button class="btn primary" [class.danger]="c.danger" type="submit" autofocus>{{ c.confirmLabel || 'OK' }}</button>
					</div>
				</form>
			}
		</dialog>
	`,
	styles: `
		dialog {
			padding: 0;
			border: 1px solid var(--border-strong);
			border-radius: var(--radius);
			background: var(--surface-solid);
			color: var(--text);
			box-shadow: var(--shadow);
			width: min(420px, calc(100vw - 32px));
		}
		dialog::backdrop {
			background: rgba(0, 0, 0, 0.55);
			backdrop-filter: blur(2px);
		}
		.box {
			display: flex;
			flex-direction: column;
			gap: 10px;
			padding: 20px;
		}
		h2 {
			font-size: 17px;
			margin: 0;
		}
		p {
			margin: 0;
			line-height: 1.45;
		}
		.actions {
			gap: 8px;
			margin-top: 8px;
		}
		.btn.danger {
			background: var(--danger, #e5484d);
			border-color: var(--danger, #e5484d);
			color: #fff;
		}
	`,
})
export class ConfirmHost {
	protected readonly svc = inject(ConfirmService);
	private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');

	constructor() {
		effect(() => {
			const open = !!this.svc.current();
			const d = this.dlg().nativeElement;
			if (open && !d.open) d.showModal();
			else if (!open && d.open) d.close();
		});
	}

	/** A click on the dialog element itself (outside the box) is a backdrop click. */
	protected onBackdrop(ev: MouseEvent): void {
		if (ev.target === this.dlg().nativeElement) this.svc.close(false);
	}
}
