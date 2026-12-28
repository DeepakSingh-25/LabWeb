import { ChangeDetectorRef, Directive, ElementRef, OnDestroy, OnInit, inject } from '@angular/core';
import { Observable, Subject, finalize, takeUntil } from 'rxjs';
import { ToastService } from '../../core/services/toast.service';
import { ListViewService } from '../components/view-switch.component';
import { Part } from './api-data';

/** Rows on one page. Cards stand 2, 3 or 4 in a row, so theirs fill whole rows. */
export const CARD_SIZES = [12, 24, 48, 96];
export const TABLE_SIZES = [10, 25, 50, 100];
export const SEARCH_DELAY_MS = 300;

/** A list of which the API searches, filters and sends one page at a time. app-pager moves between the pages. */
@Directive()
export abstract class ServerList<T> implements OnInit, OnDestroy {
  items: T[] = [];
  /** How many match in all, on every page together. */
  total = 0;
  page = 1;
  pageSizes = CARD_SIZES;
  pageSize = CARD_SIZES[0];
  loading = true;
  loadFailed = false;
  /** Whether the list on screen is the answer to a search or filter. */
  narrowed = false;
  searchTerm = '';

  /** Cards or a table, as chosen with app-view-switch. */
  readonly layout = inject(ListViewService);
  protected readonly toast = inject(ToastService);
  protected readonly view = inject(ChangeDetectorRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly superseded = new Subject<void>();
  private searchTimer?: ReturnType<typeof setTimeout>;

  protected abstract fetchPart(text: string | null, skip: number, take: number): Observable<Part<T>>;

  /** For a page with filters besides the search box. */
  protected get filtered(): boolean { return false; }
  protected resetFilters(): void { }

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    clearTimeout(this.searchTimer);
    this.superseded.next();
  }

  load(page = this.page): void {
    clearTimeout(this.searchTimer);
    // An older search that is still on its way must not overwrite this one
    this.superseded.next();
    this.loading = true;
    this.loadFailed = false;
    const text = this.searchTerm.trim() || null;
    const narrowed = text !== null || this.filtered;
    this.fetchPart(text, (page - 1) * this.pageSize, this.pageSize)
      .pipe(takeUntil(this.superseded), finalize(() => this.view.markForCheck()))
      .subscribe({
        next: ({ data, totalCount }) => {
          // The last row of the last page is gone, so the page before it is the last one now
          if (!data.length && totalCount && page > 1) {
            this.load(Math.min(page - 1, Math.ceil(totalCount / this.pageSize)));
            return;
          }
          this.items = data;
          this.total = totalCount;
          this.page = page;
          this.narrowed = narrowed;
          this.loading = false;
        },
        error: () => {
          this.items = [];
          this.total = 0;
          this.loadFailed = true;
          this.loading = false;
        }
      });
  }

  /** Asks the API once the typing stops. */
  filtersChanged(): void {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.load(1);
      this.view.markForCheck();
    }, SEARCH_DELAY_MS);
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.resetFilters();
    this.load(1);
  }

  goTo(page: number): void {
    this.load(page);
    // The pager is under the list; the new page is read from the top
    const { nativeElement } = this.host;
    if (nativeElement.getBoundingClientRect().top < 0) nativeElement.scrollIntoView({ block: 'start' });
  }

  /** Stays at the rows that are on screen now. */
  resize(size: number): void {
    const first = (this.page - 1) * this.pageSize;
    this.pageSize = size;
    this.load(Math.floor(first / size) + 1);
  }
}
