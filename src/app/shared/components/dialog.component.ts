import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, EventEmitter, HostListener, Input, OnDestroy, Output, ViewChild, inject } from '@angular/core';

let nextId = 0;

/** A box for a form or a preview. Show it with *ngIf, and make the page behind it inert. Buttons go in an element marked `footer`. */
@Component({
  selector: 'app-dialog',
  standalone: false,
  template: `
    <div class="lims-overlay-backdrop"></div>
    <div class="lims-modal-shell">
      <div class="lims-modal-dialog dialog-box" [class.is-wide]="wide" role="dialog" aria-modal="true" [attr.aria-labelledby]="titleId">
        <div class="lims-drawer-header">
          <div class="lims-drawer-header-left">
            <span class="lims-drawer-icon"><i [class]="icon" aria-hidden="true"></i></span>
            <div class="lims-drawer-header-text">
              <h2 [id]="titleId" class="lims-drawer-title">{{ title }}</h2>
              <p *ngIf="subtitle" class="lims-drawer-subtitle">{{ subtitle }}</p>
            </div>
          </div>
          <button #closer type="button" class="lims-drawer-close" [disabled]="busy" (click)="closed.emit()" aria-label="Close">
            <i class="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>
        </div>
        <div #body class="lims-drawer-body"><ng-content></ng-content></div>
        <div class="lims-drawer-footer"><ng-content select="[footer]"></ng-content></div>
      </div>
    </div>
  `,
  styles: ['.dialog-box { width: min(520px, 100%); } .dialog-box.is-wide { width: min(760px, 100%); }'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class DialogComponent implements AfterViewInit, OnDestroy {
  @Input() title = '';
  @Input() subtitle = '';
  @Input() icon = 'fa-solid fa-pen';
  @Input() wide = false;
  /** While something is being saved, the box can't be closed. */
  @Input() busy = false;
  @Output() readonly closed = new EventEmitter<void>();

  readonly titleId = `dialog-title-${++nextId}`;
  @ViewChild('body') private body!: ElementRef<HTMLElement>;
  @ViewChild('closer') private closer!: ElementRef<HTMLElement>;
  private readonly openedFrom = inject(ElementRef<HTMLElement>).nativeElement.ownerDocument.activeElement as HTMLElement | null;

  ngAfterViewInit(): void {
    const field = this.body.nativeElement.querySelector<HTMLElement>('input:not([disabled]), select:not([disabled]), textarea:not([disabled])');
    (field ?? this.closer.nativeElement).focus();
  }

  ngOnDestroy(): void {
    // The page behind is inert until the next redraw, and can't take the focus before that
    setTimeout(() => this.openedFrom?.focus());
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (!this.busy) this.closed.emit();
  }
}
