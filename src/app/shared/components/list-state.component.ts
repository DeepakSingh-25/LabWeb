import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';

/** What a list says while it has no rows to show: loading, failed, nothing found, or nothing there yet. */
@Component({
  selector: 'app-list-state',
  standalone: false,
  template: `
    <div class="lims-card lims-empty" *ngIf="loading && !count" role="status">Loading {{ nouns }}…</div>
    <div class="lims-card lims-empty" *ngIf="failed" role="alert">
      <div class="lims-empty-icon"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i></div>
      <h2>Couldn't load the {{ nouns }}</h2>
      <p>Check your connection, then try again.</p>
      <button type="button" class="btn btn-lims-outline" (click)="retry.emit()">Try again</button>
    </div>
    <ng-container *ngIf="!loading && !failed && !count">
      <div class="lims-card lims-empty" *ngIf="narrowed">
        <h2>No {{ nouns }} match</h2>
        <p>Try another word or filter.</p>
        <button type="button" class="btn btn-lims-outline" (click)="clear.emit()">Clear search and filters</button>
      </div>
      <div class="lims-card lims-empty" *ngIf="!narrowed">
        <div class="lims-empty-icon"><i [class]="icon" aria-hidden="true"></i></div>
        <h2>{{ emptyTitle || 'No ' + nouns + ' yet' }}</h2>
        <p>{{ emptyText }}</p>
        <ng-content></ng-content>
      </div>
    </ng-container>
  `,
  styles: [`
    h2 { margin: 0 0 .3rem; color: var(--lims-navy); font-size: 1rem; font-weight: 700; }
    p { margin: 0 auto .9rem; max-width: 44ch; font-size: .85rem; line-height: 1.5; }
  `],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class ListStateComponent {
  @Input() nouns = 'records';
  @Input() icon = 'fa-solid fa-folder-open';
  @Input() emptyTitle = '';
  @Input() emptyText = '';
  @Input() loading = false;
  @Input() failed = false;
  @Input() narrowed = false;
  @Input() count = 0;
  @Output() readonly retry = new EventEmitter<void>();
  @Output() readonly clear = new EventEmitter<void>();
}
