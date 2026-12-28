import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';

/**
 * Asks before something that can't be undone. Show it with *ngIf; it opens by itself.
 * A native dialog keeps the focus inside, closes on Escape and gives the focus back.
 */
@Component({
  selector: 'app-confirm-dialog',
  standalone: false,
  template: `
    <dialog #dialog aria-labelledby="confirm-title" (cancel)="onEscape($event)">
      <h2 id="confirm-title">{{ title }}</h2>
      <p>{{ message }}</p>
      <div class="confirm-actions">
        <button type="button" class="btn btn-lims-outline" [disabled]="busy" (click)="cancelled.emit()">{{ cancelLabel }}</button>
        <button type="button" class="btn confirm-danger" [disabled]="busy" (click)="confirmed.emit()">
          {{ busy ? busyLabel : confirmLabel }}
        </button>
      </div>
    </dialog>
  `,
  styles: [`
    dialog {
      width: min(420px, calc(100vw - 2rem));
      padding: 1.4rem;
      border: 1px solid var(--lims-border);
      border-radius: 14px;
      background: var(--lims-surface);
      color: var(--lims-text);
      box-shadow: 0 24px 60px rgba(15, 23, 42, .22);
    }
    dialog::backdrop { background: rgba(15, 23, 42, .45); }
    h2 { margin: 0 0 .5rem; color: var(--lims-navy); font-size: 1.1rem; font-weight: 700; overflow-wrap: anywhere; }
    p { margin: 0; color: var(--lims-text-muted); font-size: .88rem; line-height: 1.55; }
    .confirm-actions { display: flex; justify-content: flex-end; gap: .65rem; margin-top: 1.4rem; }
    .confirm-actions .btn { min-height: 40px; }
    .confirm-actions .btn:focus-visible { outline: 2px solid var(--lims-primary) !important; outline-offset: 2px; }
    .confirm-danger { border: 1px solid #c62828; border-radius: var(--lims-radius-sm); background: #c62828; color: #fff; font-size: .82rem; font-weight: 600; padding: .48rem 1rem; }
    .confirm-danger:hover, .confirm-danger:disabled { background: #a81f1f; border-color: #a81f1f; color: #fff; }
  `],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class ConfirmDialogComponent implements AfterViewInit {
  @Input() title = '';
  @Input() message = '';
  @Input() confirmLabel = 'Delete';
  @Input() busyLabel = 'Deleting…';
  @Input() cancelLabel = 'Cancel';
  @Input() busy = false;
  @Output() readonly confirmed = new EventEmitter<void>();
  @Output() readonly cancelled = new EventEmitter<void>();

  @ViewChild('dialog') private dialog!: ElementRef<HTMLDialogElement>;

  ngAfterViewInit(): void {
    this.dialog.nativeElement.showModal();
  }

  onEscape(event: Event): void {
    // The parent decides when to remove the dialog
    event.preventDefault();
    if (!this.busy) this.cancelled.emit();
  }
}
