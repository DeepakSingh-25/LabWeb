import { ChangeDetectionStrategy, ChangeDetectorRef, Component, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { Subject, finalize, forkJoin, map, takeUntil } from 'rxjs';
import { LookupItem, LookupKind, LookupService } from '../catalog/lookup.service';
import { rupees } from '../catalog/money';
import { SEARCH_DELAY_MS } from '../catalog/server-list';

const TAKE = 20;

export interface PickItem extends LookupItem { kind: LookupKind; }

/** A line for something the page knows already, such as a test that is in the package being edited. */
export const pickItem = (kind: LookupKind, known: Partial<LookupItem> & Pick<LookupItem, 'id' | 'name'>): PickItem => ({
  code: null, hint: null, unit: null, price: null, quantity: null, expiryDate: null, criticalLow: null, criticalHigh: null, testIds: null, ...known, kind
});

interface Group { kind: LookupKind; items: PickItem[]; loaded: number; total: number; }

/** A list to tick several from. The server searches it; what is chosen already stands on top. The page keeps the choice. */
@Component({
  selector: 'app-lookup-picker',
  standalone: false,
  template: `
    <input type="search" class="form-control lims-input" [placeholder]="placeholder" [attr.aria-label]="placeholder" maxlength="100"
      [(ngModel)]="text" [ngModelOptions]="{ standalone: true }" (ngModelChange)="typed()" (keydown.enter)="$event.preventDefault()">
    <ul class="picker-list">
      <li *ngFor="let item of pinned; trackBy: trackById"><ng-container *ngTemplateOutlet="row; context: { $implicit: item }"></ng-container></li>
      <ng-container *ngFor="let group of groups; trackBy: trackByKind">
        <li *ngFor="let item of group.items; trackBy: trackById"><ng-container *ngTemplateOutlet="row; context: { $implicit: item }"></ng-container></li>
        <li *ngIf="group.total > group.loaded" class="picker-note">
          <button type="button" class="add-link" [disabled]="state === 'busy'" (click)="more(group)">Show more {{ group.kind }} ({{ group.total - group.loaded }})</button>
        </li>
      </ng-container>
      <li *ngIf="state === 'busy' && !count" class="picker-note" role="status">Loading…</li>
      <li *ngIf="state === 'failed'" class="picker-note" role="alert">The list could not be loaded. <button type="button" class="add-link" (click)="find()">Try again</button></li>
      <li *ngIf="state === 'ready' && !count" class="picker-note" role="status">{{ text.trim() ? 'Nothing matches.' : emptyText }}</li>
    </ul>
    <ng-template #row let-item>
      <label class="picker-row" [class.is-off]="note(item)">
        <input type="checkbox" [checked]="isChosen(item) || !!note(item)" [disabled]="!!note(item)" (change)="toggled.emit(item)">
        <span>{{ item.name }} <small>{{ details(item) }}</small></span>
        <span class="picker-price">{{ item.price === null ? '' : rupees(item.price) }}</span>
      </label>
    </ng-template>
  `,
  styleUrl: '../catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class LookupPickerComponent implements OnInit, OnDestroy {
  @Input({ required: true }) kinds: LookupKind[] = [];
  @Input() chosen: PickItem[] = [];
  /** Shown as given here instead of as the server has it now, and also when it is no longer offered. */
  @Input() known: PickItem[] = [];
  @Input() placeholder = 'Search';
  @Input() emptyText = 'Nothing to choose from yet.';
  /** Why a line can't be changed; empty when it can. */
  @Input() note: (item: PickItem) => string = () => '';
  @Output() readonly toggled = new EventEmitter<PickItem>();

  readonly rupees = rupees;
  text = '';
  pinned: PickItem[] = [];
  groups: Group[] = [];
  state: 'busy' | 'ready' | 'failed' = 'busy';
  private readonly superseded = new Subject<void>();
  private timer?: ReturnType<typeof setTimeout>;

  constructor(private readonly lookups: LookupService, private readonly view: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.find();
  }

  ngOnDestroy(): void {
    clearTimeout(this.timer);
    this.superseded.next();
  }

  get count(): number {
    return this.pinned.length + this.groups.reduce((sum, group) => sum + group.items.length, 0);
  }

  isChosen(item: PickItem): boolean {
    return this.chosen.some(other => other.id === item.id);
  }

  details(item: PickItem): string {
    return [item.code, item.kind === 'packages' ? 'Package' : item.hint, this.note(item)].filter(Boolean).join(' · ');
  }

  typed(): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.find();
      this.view.markForCheck();
    }, SEARCH_DELAY_MS);
  }

  /** Ticking a line doesn't move it, so the list stays still under the pointer; the next search does. */
  find(): void {
    this.superseded.next();
    this.state = 'busy';
    const term = this.text.trim().toLowerCase();
    forkJoin(this.kinds.map(kind => this.fetch(kind, 0))).pipe(takeUntil(this.superseded), finalize(() => this.view.markForCheck())).subscribe({
      next: groups => {
        const mine = [...this.known, ...this.chosen.filter(item => !this.known.some(other => other.id === item.id))];
        this.pinned = mine.filter(item => !term || [item.name, item.code].some(text => text?.toLowerCase().includes(term)));
        const pinned = new Set(this.pinned.map(item => item.id));
        this.groups = groups.map(group => ({ ...group, items: group.items.filter(item => !pinned.has(item.id)) }));
        this.state = 'ready';
      },
      error: () => { this.state = 'failed'; }
    });
  }

  more(group: Group): void {
    this.superseded.next();
    this.state = 'busy';
    this.fetch(group.kind, group.loaded).pipe(takeUntil(this.superseded), finalize(() => this.view.markForCheck())).subscribe({
      next: ({ items, loaded, total }) => {
        const shown = new Set([...this.pinned, ...group.items].map(item => item.id));
        group.items = [...group.items, ...items.filter(item => !shown.has(item.id))];
        group.loaded += loaded;
        group.total = loaded ? total : group.loaded;
        this.state = 'ready';
      },
      error: () => { this.state = 'failed'; }
    });
  }

  trackById(_index: number, item: PickItem): string { return item.id; }
  trackByKind(_index: number, group: Group): string { return group.kind; }

  private fetch(kind: LookupKind, skip: number) {
    return this.lookups.find(kind, { text: this.text.trim() || null, skip, take: TAKE }).pipe(
      map(({ data, totalCount }): Group => ({ kind, items: data.map(item => ({ ...item, kind })), loaded: data.length, total: totalCount })));
  }
}
