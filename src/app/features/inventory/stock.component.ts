import { formatDate } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Observable, finalize } from 'rxjs';
import { Part } from '../../shared/catalog/api-data';
import { LookupItem, LookupService } from '../../shared/catalog/lookup.service';
import { rupees } from '../../shared/catalog/money';
import { PagedList } from '../../shared/catalog/paged-list';
import { TABLE_SIZES } from '../../shared/catalog/server-list';
import { isoDate } from '../patients/patient-age';
import { InventoryService, STOCK_OUT_REASONS, StockMovement } from './inventory.service';
import { isQuantity, quantityText } from './quantities';

/** What went in and out of the store. */
@Component({
  selector: 'app-stock',
  standalone: false,
  templateUrl: './stock.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class StockComponent extends PagedList<StockMovement> {
  override pageSizes = TABLE_SIZES;
  override pageSize = 25;
  readonly rupees = rupees;
  readonly quantityText = quantityText;
  readonly reasons = STOCK_OUT_REASONS;
  readonly today = isoDate(new Date());
  isOutFilter: boolean | null = null;
  from = '';
  to = '';

  item: LookupItem | null = null;
  batch: LookupItem | null = null;
  readonly inStore = (item: LookupItem): string => `${quantityText(item.quantity ?? 0)} ${item.unit} in store`;
  readonly leftOf = (batch: LookupItem): string =>
    `${quantityText(batch.quantity ?? 0)} left${batch.expiryDate ? `, expires ${formatDate(batch.expiryDate, 'd MMM y', 'en-US')}` : ''}`;
  entry = this.emptyEntry();
  submitted = false;

  constructor(private readonly inventory: InventoryService, private readonly lookups: LookupService) {
    super();
  }

  protected override get filtered(): boolean { return this.isOutFilter !== null || !!(this.from || this.to); }
  protected override resetFilters(): void {
    this.isOutFilter = null;
    this.from = this.to = '';
  }

  protected fetchPart(text: string | null, skip: number, take: number): Observable<Part<StockMovement>> {
    return this.inventory.movements({ text, skip, take, isOut: this.isOutFilter, from: this.from || null, to: this.to || null });
  }

  get isOut(): boolean { return this.dialog === 'out'; }

  start(dialog: 'in' | 'out'): void {
    this.entry = this.emptyEntry();
    this.item = this.batch = null;
    this.submitted = false;
    this.open(dialog);
  }

  get unit(): string {
    return this.item?.unit ?? '';
  }

  /** Going out: the batch that expires first is taken first. */
  itemChosen(item: LookupItem | null): void {
    this.item = item;
    this.batch = null;
    this.entry.batchId = '';
    if (!item || !this.isOut) return;
    this.lookups.find('stock-batches', { parentId: item.id, take: 1 }).pipe(finalize(() => this.view.markForCheck())).subscribe({
      next: ({ data: [first] }) => {
        if (!first || this.item !== item || this.batch) return;
        this.batch = first;
        this.entry.batchId = first.id;
      },
      // The batch can still be chosen by hand
      error: () => undefined
    });
  }

  get problem(): string {
    const { itemId, quantity, movedOn, batchNumber, unitCost } = this.entry;
    if (!itemId) return 'Choose an item.';
    if (this.isOut && !this.batch) return 'Choose a batch.';
    if (!this.isOut && !batchNumber.trim()) return 'Enter the batch number from the pack.';
    if (!isQuantity(quantity) || !+quantity) return 'Enter a quantity like 10 or 2.5.';
    if (this.isOut && +quantity > this.batch!.quantity!) return `Only ${quantityText(this.batch!.quantity!)} ${this.unit} of this batch are left.`;
    if (!movedOn || movedOn > this.today) return 'Enter today or an earlier date.';
    if (!this.isOut && unitCost.trim() && !isQuantity(unitCost)) return 'Enter a cost like 350 or 350.50.';
    return '';
  }

  save(): void {
    this.submitted = true;
    if (this.problem) return;
    const { entry, isOut, batch } = this;
    this.run(this.inventory.move({
      itemId: entry.itemId, isOut, quantity: +entry.quantity, movedOn: entry.movedOn,
      batchNumber: isOut ? batch!.name : entry.batchNumber.trim(), expiryDate: isOut ? batch!.expiryDate : entry.expiryDate || null,
      unitCost: !isOut && entry.unitCost.trim() ? +entry.unitCost : null, note: isOut ? entry.reason : entry.note.trim() || null
    }), saved => `${quantityText(saved.quantity)} ${saved.unit} of ${saved.itemName} went ${saved.isOut ? 'out' : 'in'}.`);
  }

  private emptyEntry() {
    return { itemId: '', batchId: '', batchNumber: '', expiryDate: '', quantity: '', movedOn: this.today, unitCost: '', reason: STOCK_OUT_REASONS[0], note: '' };
  }
}
