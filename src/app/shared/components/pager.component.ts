import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { ServerList } from '../catalog/server-list';

/** Under a list: how much of it is on screen, how many rows a page has, and the way to the other pages. */
@Component({
  selector: 'app-pager',
  standalone: false,
  template: `
    <nav class="pager" *ngIf="total" aria-label="Pages of the list">
      <label class="size">Rows per page
        <select class="form-select lims-select" [ngModel]="size" [ngModelOptions]="{ standalone: true }" (ngModelChange)="sizeChange.emit($event)">
          <option *ngFor="let option of sizes" [ngValue]="option">{{ option }}</option>
        </select>
      </label>
      <span class="range" role="status">Showing {{ first | number }}–{{ last | number }} of {{ total | number }}</span>
      <div class="pages">
        <button type="button" class="edge" title="First page" aria-label="First page" [disabled]="busy || page === 1" (click)="go(1)"><i class="fa-solid fa-angles-left" aria-hidden="true"></i></button>
        <button type="button" title="Previous page" aria-label="Previous page" [disabled]="busy || page === 1" (click)="go(page - 1)"><i class="fa-solid fa-angle-left" aria-hidden="true"></i></button>
        <button type="button" class="number" *ngFor="let number of numbers" [class.is-current]="number === page" [attr.aria-current]="number === page ? 'page' : null"
          [attr.aria-label]="'Page ' + number" [disabled]="busy && number !== page" (click)="go(number)">{{ number }}</button>
        <span class="short">Page {{ page }} of {{ pages }}</span>
        <button type="button" title="Next page" aria-label="Next page" [disabled]="busy || page >= pages" (click)="go(page + 1)"><i class="fa-solid fa-angle-right" aria-hidden="true"></i></button>
        <button type="button" class="edge" title="Last page" aria-label="Last page" [disabled]="busy || page >= pages" (click)="go(pages)"><i class="fa-solid fa-angles-right" aria-hidden="true"></i></button>
      </div>
    </nav>
  `,
  styles: [`
    .pager { display: flex; flex-wrap: wrap; align-items: center; gap: .6rem 1.25rem; margin-top: 1.1rem; color: var(--lims-text-muted); font-size: .84rem; }
    .size { display: flex; align-items: center; gap: .5rem; margin: 0; }
    .size select { width: auto; min-width: 76px; height: 36px; padding-block: 0; }
    .range { font-variant-numeric: tabular-nums; }
    .pages { display: flex; align-items: center; gap: .3rem; margin-left: auto; }
    .pages button { display: inline-grid; place-items: center; min-width: 36px; height: 36px; padding: 0 .55rem; border: 1px solid var(--lims-border); border-radius: 8px; background: var(--lims-surface); color: var(--lims-text); font-size: .84rem; font-weight: 600; font-variant-numeric: tabular-nums; }
    .pages button:hover:not(:disabled):not(.is-current) { border-color: var(--lims-primary-border); background: var(--lims-primary-soft); color: var(--lims-primary); }
    .pages button:focus-visible { outline: 2px solid var(--lims-primary); outline-offset: 1px; }
    .pages button:disabled { opacity: .45; }
    .pages .is-current { border-color: var(--lims-primary); background: var(--lims-primary); color: #fff; }
    .short { display: none; padding: 0 .4rem; color: var(--lims-text); font-weight: 600; font-variant-numeric: tabular-nums; }
    @media (max-width: 767px) {
      .pager { justify-content: space-between; }
      .pages { width: 100%; margin: 0; justify-content: space-between; }
      .pages .number { display: none; }
      .short { display: inline; }
      .pages button { min-width: 44px; height: 44px; }
    }
  `],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class PagerComponent {
  @Input() total = 0;
  @Input() page = 1;
  @Input() size = 10;
  @Input() sizes: number[] = [];
  @Input() busy = false;
  @Output() readonly pageChange = new EventEmitter<number>();
  @Output() readonly sizeChange = new EventEmitter<number>();

  get pages(): number { return Math.max(1, Math.ceil(this.total / this.size)); }
  get first(): number { return (this.page - 1) * this.size + 1; }
  get last(): number { return Math.min(this.page * this.size, this.total); }

  /** Five at most, with the current one in the middle where possible. */
  get numbers(): number[] {
    const start = Math.max(1, Math.min(this.page - 2, this.pages - 4));
    return Array.from({ length: Math.min(5, this.pages) }, (_, index) => start + index);
  }

  go(page: number): void {
    if (page !== this.page) this.pageChange.emit(page);
  }
}

/** The pager of a page built on ServerList: <app-list-pager [list]="this">. */
@Component({
  selector: 'app-list-pager',
  standalone: false,
  template: `<app-pager *ngIf="!list.loadFailed" [total]="list.items.length ? list.total : 0" [page]="list.page" [size]="list.pageSize" [sizes]="list.pageSizes" [busy]="list.loading"
    (pageChange)="list.goTo($event)" (sizeChange)="list.resize($event)"></app-pager>`,
  changeDetection: ChangeDetectionStrategy.Eager
})
export class ListPagerComponent {
  @Input({ required: true }) list!: ServerList<unknown>;
}
