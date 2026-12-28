import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from '../../core/models/lims.models';
import { ApiService } from '../../core/services/api.service';
import { Part, unwrap, unwrapPart } from '../../shared/catalog/api-data';
import { CatalogStore } from '../../shared/catalog/catalog-page';

/** Lists as the API has them. */
export const ITEM_CATEGORIES = ['Reagents', 'Consumables', 'Test Kits', 'Equipment', 'Other'];
export const ORDER_STATUSES = ['Ordered', 'Partly received', 'Received', 'Cancelled'];
export const STOCK_OUT_REASONS = ['Used in lab', 'Expired', 'Damaged', 'Returned to supplier', 'Count correction'];

export interface InventoryItem {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  minStock: number;
  isActive: boolean;
}
/** The opening quantity is only for a new item; afterwards stock moves in and out. */
export type InventoryItemInput = Omit<InventoryItem, 'id' | 'quantity'> & { openingQuantity: number };

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  mobileNo: string;
  email: string | null;
  address: string | null;
  isActive: boolean;
}
export type SupplierInput = Omit<Supplier, 'id'>;

export interface StockBatch {
  id: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  unit: string;
  batchNumber: string;
  expiryDate: string | null;
  quantity: number;
}

export interface StockMovement {
  id: string;
  itemCode: string;
  itemName: string;
  unit: string;
  batchNumber: string;
  expiryDate: string | null;
  isOut: boolean;
  quantity: number;
  unitCost: number | null;
  movedOn: string;
  note: string | null;
  purchaseCode: string | null;
  updatedBy: string;
}

export interface MovementInput {
  itemId: string;
  isOut: boolean;
  quantity: number;
  batchNumber: string;
  expiryDate: string | null;
  movedOn: string;
  unitCost: number | null;
  note: string | null;
}

export interface PurchaseLine {
  id: string;
  itemId: string;
  itemCode: string;
  itemName: string;
  unit: string;
  quantity: number;
  unitCost: number;
  received: number;
}

export interface PurchaseOrder {
  id: string;
  code: string;
  supplierId: string;
  supplierName: string;
  orderDate: string;
  expectedDate: string | null;
  status: string;
  notes: string | null;
  total: number;
  lines: PurchaseLine[];
}

export interface PurchaseOrderInput {
  supplierId: string;
  orderDate: string;
  expectedDate: string | null;
  notes: string | null;
  lines: { itemId: string; quantity: number; unitCost: number }[];
}

@Injectable({ providedIn: 'root' })
export class InventoryService {
  readonly items = this.store<InventoryItem, InventoryItemInput>('inventory/items');
  readonly suppliers = this.store<Supplier, SupplierInput>('inventory/suppliers');

  constructor(private readonly api: ApiService) {}

  /** Only what is in stock, earliest expiry first. */
  batches(search: { text: string | null; expiresFrom: string | null; expiresTo: string | null; skip: number; take: number }): Observable<Part<StockBatch>> {
    return this.api.post<ApiResponse<Part<StockBatch>>>('inventory/batches/search', search).pipe(unwrapPart());
  }
  movements(search: { text: string | null; isOut: boolean | null; from: string | null; to: string | null; skip: number; take: number }): Observable<Part<StockMovement>> {
    return this.api.post<ApiResponse<Part<StockMovement>>>('inventory/movements/search', search).pipe(unwrapPart());
  }
  move(input: MovementInput): Observable<StockMovement> { return this.post('inventory/movements', input); }

  orders(search: { text: string | null; status: string | null; skip: number; take: number }): Observable<Part<PurchaseOrder>> {
    return this.api.post<ApiResponse<Part<PurchaseOrder>>>('inventory/purchase-orders/search', search).pipe(unwrapPart());
  }
  addOrder(input: PurchaseOrderInput): Observable<PurchaseOrder> { return this.post('inventory/purchase-orders', input); }
  receive(id: string, input: { receivedOn: string; lines: { lineId: string; quantity: number; batchNumber: string; expiryDate: string | null }[] }): Observable<PurchaseOrder> {
    return this.post(`inventory/purchase-orders/${id}/receive`, input);
  }
  cancelOrder(id: string): Observable<PurchaseOrder> { return this.post(`inventory/purchase-orders/${id}/cancel`, {}); }

  private post<T>(path: string, body: unknown): Observable<T> {
    return this.api.post<ApiResponse<T>>(path, body).pipe(unwrap());
  }

  private store<T, TInput>(path: string): CatalogStore<T, TInput> {
    return {
      search: search => this.api.post<ApiResponse<Part<T>>>(`${path}/search`, search).pipe(unwrapPart()),
      save: (input, id) => (id ? this.api.put<ApiResponse<T>>(`${path}/${id}`, input) : this.api.post<ApiResponse<T>>(path, input)).pipe(unwrap()),
      delete: id => this.api.delete(`${path}/${id}`)
    };
  }
}
