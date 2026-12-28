import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Observable } from 'rxjs';
import { Part } from '../../shared/catalog/api-data';
import { colorFor } from '../../shared/catalog/catalog-colors';
import { LookupItem } from '../../shared/catalog/lookup.service';
import { rupees } from '../../shared/catalog/money';
import { PagedList } from '../../shared/catalog/paged-list';
import { isoDate } from '../patients/patient-age';
import { InventoryService, ORDER_STATUSES, PurchaseLine, PurchaseOrder } from './inventory.service';
import { isQuantity, quantityText } from './quantities';

interface OrderLine { itemId: string; quantity: string; unitCost: string; }
interface ReceiptLine { line: PurchaseLine; open: number; quantity: string; batchNumber: string; expiryDate: string; }

@Component({
  selector: 'app-purchase-orders',
  standalone: false,
  templateUrl: './purchase-orders.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  styles: ['.order-line { display: grid; grid-template-columns: minmax(0, 1fr) 90px 110px 40px; gap: .5rem; align-items: end; } @media (max-width: 575px) { .order-line { grid-template-columns: 1fr 1fr 40px; } .order-line .wide { grid-column: 1 / -1; } }'],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class PurchaseOrdersComponent extends PagedList<PurchaseOrder> {
  readonly statuses = ORDER_STATUSES;
  readonly rupees = rupees;
  readonly quantityText = quantityText;
  readonly colorFor = colorFor;
  readonly today = isoDate(new Date());
  status = '';

  readonly unitOf = (item: LookupItem): string => item.unit ?? '';
  submitted = false;
  order = this.emptyOrder();
  receipt: { receivedOn: string; lines: ReceiptLine[] } = { receivedOn: this.today, lines: [] };

  constructor(private readonly inventory: InventoryService) {
    super();
  }

  protected override get filtered(): boolean { return !!this.status; }
  protected override resetFilters(): void { this.status = ''; }

  protected fetchPart(text: string | null, skip: number, take: number): Observable<Part<PurchaseOrder>> {
    return this.inventory.orders({ text, skip, take, status: this.status || null });
  }

  isOpen(order: PurchaseOrder): boolean {
    return order.status === 'Ordered' || order.status === 'Partly received';
  }

  // ----- new order -----
  startOrder(): void {
    this.order = this.emptyOrder();
    this.submitted = false;
    this.open('order');
  }

  addLine(): void {
    this.order.lines.push({ itemId: '', quantity: '', unitCost: '' });
  }

  get orderTotal(): number {
    return this.order.lines.reduce((sum, line) => sum + (isQuantity(line.quantity) && isQuantity(line.unitCost) ? +line.quantity * +line.unitCost : 0), 0);
  }

  get orderProblem(): string {
    const { supplierId, orderDate, expectedDate, lines } = this.order;
    if (!supplierId) return 'Choose a supplier.';
    if (!orderDate || orderDate > this.today) return 'Enter today or an earlier order date.';
    if (expectedDate && expectedDate < orderDate) return "The delivery can't be before the order.";
    if (lines.some(line => !line.itemId)) return 'Choose an item on every line, or remove the line.';
    if (new Set(lines.map(line => line.itemId)).size !== lines.length) return 'The same item is on two lines. Keep one of them.';
    if (lines.some(line => !isQuantity(line.quantity) || !+line.quantity)) return 'Enter a quantity on every line, like 10 or 2.5.';
    if (lines.some(line => !isQuantity(line.unitCost))) return 'Enter the unit cost on every line. Use 0 if it is free.';
    return '';
  }

  saveOrder(): void {
    this.submitted = true;
    if (this.orderProblem) return;
    const { supplierId, orderDate, expectedDate, notes, lines } = this.order;
    this.run(this.inventory.addOrder({
      supplierId, orderDate, expectedDate: expectedDate || null, notes: notes.trim() || null,
      lines: lines.map(line => ({ itemId: line.itemId, quantity: +line.quantity, unitCost: +line.unitCost }))
    }), saved => `${saved.code} to ${saved.supplierName} was added.`);
  }

  // ----- goods received -----
  startReceipt(order: PurchaseOrder): void {
    this.submitted = false;
    this.receipt = {
      receivedOn: this.today,
      lines: order.lines.filter(line => line.received < line.quantity).map(line => {
        const open = Math.round((line.quantity - line.received) * 100) / 100;
        return { line, open, quantity: String(open), batchNumber: '', expiryDate: '' };
      })
    };
    this.open('receive', order);
  }

  get receiptProblem(): string {
    const { receivedOn, lines } = this.receipt;
    if (!receivedOn || receivedOn > this.today) return 'Enter today or an earlier date.';
    const came = lines.filter(line => line.quantity.trim() && +line.quantity !== 0);
    if (!came.length) return 'Enter how much came of at least one item.';
    const wrong = came.find(line => !isQuantity(line.quantity) || +line.quantity > line.open);
    if (wrong) return `Enter ${quantityText(wrong.open)} or less for ${wrong.line.itemName}.`;
    const unnamed = came.find(line => !line.batchNumber.trim());
    return unnamed ? `Enter the batch number of ${unnamed.line.itemName}.` : '';
  }

  saveReceipt(): void {
    this.submitted = true;
    if (this.receiptProblem || !this.current) return;
    this.run(this.inventory.receive(this.current.id, {
      receivedOn: this.receipt.receivedOn,
      lines: this.receipt.lines.filter(line => +line.quantity > 0).map(line => ({
        lineId: line.line.id, quantity: +line.quantity, batchNumber: line.batchNumber.trim(), expiryDate: line.expiryDate || null
      }))
    }), saved => `The goods of ${saved.code} are in stock${saved.status === 'Received' ? '' : '; the rest is still to come'}.`);
  }

  cancelOrder(): void {
    if (this.current) this.run(this.inventory.cancelOrder(this.current.id), saved => `${saved.code} was cancelled.`);
  }

  private emptyOrder() {
    return { supplierId: '', orderDate: this.today, expectedDate: '', notes: '', lines: [{ itemId: '', quantity: '', unitCost: '' }] as OrderLine[] };
  }
}
