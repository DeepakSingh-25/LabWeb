import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { LookupItem, LookupService } from '../../shared/catalog/lookup.service';
import { pickItem } from '../../shared/components/lookup-picker.component';
import { SharedModule } from '../../shared/shared.module';
import { ExpiryComponent } from './expiry.component';
import { InventoryService, PurchaseOrder, StockBatch, StockMovement } from './inventory.service';
import { PurchaseOrdersComponent } from './purchase-orders.component';
import { daysUntil } from './quantities';
import { StockComponent } from './stock.component';

describe('Inventory', () => {
  const item: LookupItem = pickItem('inventory-items', { id: 'i', code: 'EDTA', name: 'EDTA tube', unit: 'Piece', quantity: 30 });
  const first: LookupItem = pickItem('stock-batches', { id: 'b1', name: 'L1', unit: 'Piece', quantity: 10, expiryDate: '2027-01-20' });
  const batch: StockBatch = { id: 'b1', itemId: 'i', itemCode: 'EDTA', itemName: 'EDTA tube', unit: 'Piece', batchNumber: 'L1', expiryDate: '2027-01-20', quantity: 10 };
  const order: PurchaseOrder = {
    id: 'o', code: 'PO-1001', supplierId: 's', supplierName: 'BioMed', orderDate: '2026-12-20', expectedDate: null, status: 'Partly received', notes: null, total: 45,
    lines: [
      { id: 'l1', itemId: 'i', itemCode: 'EDTA', itemName: 'EDTA tube', unit: 'Piece', quantity: 10.3, unitCost: 4.5, received: 10.1 },
      { id: 'l2', itemId: 'j', itemCode: 'GEL', itemName: 'Gel tube', unit: 'Piece', quantity: 5, unitCost: 0, received: 5 }
    ]
  };
  let inventory: { [key: string]: jasmine.Spy };
  let find: jasmine.Spy;

  beforeEach(() => {
    inventory = jasmine.createSpyObj('InventoryService', ['batches', 'movements', 'move', 'orders', 'addOrder', 'receive']);
    find = jasmine.createSpy().and.returnValue(of({ data: [first], totalCount: 2 }));
    inventory['batches'].and.returnValue(of({ data: [batch], totalCount: 40 }));
    inventory['movements'].and.returnValue(of({ data: [], totalCount: 0 }));
    inventory['orders'].and.returnValue(of({ data: [order], totalCount: 1 }));
    inventory['move'].and.returnValue(of({ quantity: 4, unit: 'Piece', itemName: 'EDTA tube', isOut: true } as StockMovement));
    inventory['receive'].and.returnValue(of({ ...order, status: 'Received' }));
    TestBed.configureTestingModule({
      declarations: [ExpiryComponent, PurchaseOrdersComponent, StockComponent],
      imports: [SharedModule],
      providers: [
        provideRouter([]),
        { provide: InventoryService, useValue: inventory },
        { provide: LookupService, useValue: { find } },
        { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['success', 'error']) },
        { provide: PermissionService, useValue: { hasAnyRole: () => true } }
      ]
    });
  });

  it('should count whole days to an expiry date', () => {
    const lateEvening = new Date(2026, 11, 24, 23, 50);
    expect(daysUntil('2026-12-25', lateEvening)).toBe(1);
    expect(daysUntil('2026-12-24', lateEvening)).toBe(0);
    expect(daysUntil('2026-12-01', lateEvening)).toBe(-23);
  });

  it('should take stock from the batch that expires first, and never more than it has', () => {
    const fixture = TestBed.createComponent(StockComponent);
    const page = fixture.componentInstance;
    fixture.detectChanges();
    page.start('out');
    page.entry.itemId = 'i';
    page.itemChosen(item);
    expect(find).toHaveBeenCalledOnceWith('stock-batches', { parentId: 'i', take: 1 });
    expect(page.batch?.name).toBe('L1');

    page.entry.quantity = '11';
    page.save();
    expect(page.problem).toBe('Only 10 Piece of this batch are left.');
    expect(inventory['move']).not.toHaveBeenCalled();

    page.entry.quantity = '4';
    page.save();
    expect(inventory['move']).toHaveBeenCalledOnceWith(jasmine.objectContaining({ itemId: 'i', isOut: true, quantity: 4, batchNumber: 'L1', expiryDate: '2027-01-20', unitCost: null, note: 'Used in lab' }));
  });

  it('should ask for the batches that expire soon, and turn the pages', () => {
    const fixture = TestBed.createComponent(ExpiryComponent);
    const page = fixture.componentInstance;
    fixture.detectChanges();
    expect(inventory['batches']).toHaveBeenCalledOnceWith({ text: null, skip: 0, take: 25, expiresFrom: null, expiresTo: null });
    page.filter = 'Expires soon';
    page.load(1);
    const { expiresFrom, expiresTo } = inventory['batches'].calls.mostRecent().args[0];
    expect([daysUntil(expiresFrom), daysUntil(expiresTo)]).toEqual([0, 60]);
    page.filter = 'Expired';
    page.goTo(2);
    const { expiresFrom: none, expiresTo: yesterday, skip } = inventory['batches'].calls.mostRecent().args[0];
    expect([none, daysUntil(yesterday), skip]).toEqual([null, -1, 25]);
  });

  it('should receive only what is still to come', () => {
    const fixture = TestBed.createComponent(PurchaseOrdersComponent);
    const page = fixture.componentInstance;
    fixture.detectChanges();
    page.startReceipt(order);
    // 10.3 less 10.1, without the rounding error of a computer
    expect(page.receipt.lines.map(line => line.quantity)).toEqual(['0.2']);
    page.receipt.lines[0].quantity = '0.3';
    expect(page.receiptProblem).toBe('Enter 0.2 or less for EDTA tube.');
    page.receipt.lines[0].quantity = '0.2';
    expect(page.receiptProblem).toContain('batch number');
    page.receipt.lines[0].batchNumber = ' L9 ';
    page.saveReceipt();
    expect(inventory['receive']).toHaveBeenCalledOnceWith('o', { receivedOn: page.today, lines: [{ lineId: 'l1', quantity: 0.2, batchNumber: 'L9', expiryDate: null }] });
  });

  it('should refuse an order with the same item on two lines', () => {
    const fixture = TestBed.createComponent(PurchaseOrdersComponent);
    const page = fixture.componentInstance;
    fixture.detectChanges();
    page.startOrder();
    page.order.supplierId = 's';
    page.order.lines = [{ itemId: 'i', quantity: '1', unitCost: '2' }, { itemId: 'i', quantity: '1', unitCost: '2' }];
    page.saveOrder();
    expect(page.orderProblem).toContain('two lines');
    expect(inventory['addOrder']).not.toHaveBeenCalled();
  });
});
