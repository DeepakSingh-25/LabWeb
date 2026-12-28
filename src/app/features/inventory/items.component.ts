import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { UserRole } from '../../core/models/lims.models';
import { colorFor } from '../../shared/catalog/catalog-colors';
import { CODE_PATTERN, CatalogPage, CatalogStore, required } from '../../shared/catalog/catalog-page';
import { ITEM_CATEGORIES, InventoryItem, InventoryItemInput, InventoryService } from './inventory.service';
import { QUANTITY_PATTERN, quantityText } from './quantities';

@Component({
  selector: 'app-inventory-items',
  standalone: false,
  templateUrl: './items.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class InventoryItemsComponent extends CatalogPage<InventoryItem, InventoryItemInput> {
  readonly categories = ITEM_CATEGORIES;
  readonly units = ['Piece', 'Box', 'Pack', 'Bottle', 'Kit', 'Vial', 'ml', 'Litre'];
  readonly colorFor = colorFor;
  readonly quantityText = quantityText;
  category = '';
  onlyLow = false;

  readonly form = new FormGroup({
    code: new FormControl('', { nonNullable: true, validators: [required, Validators.maxLength(20), Validators.pattern(CODE_PATTERN)] }),
    name: new FormControl('', { nonNullable: true, validators: [required, Validators.maxLength(150)] }),
    category: new FormControl(ITEM_CATEGORIES[0], { nonNullable: true }),
    unit: new FormControl('', { nonNullable: true, validators: [required, Validators.maxLength(30)] }),
    minStock: new FormControl('', { nonNullable: true, validators: [required, Validators.pattern(QUANTITY_PATTERN)] }),
    openingQuantity: new FormControl('', { nonNullable: true, validators: [Validators.pattern(QUANTITY_PATTERN)] }),
    isActive: new FormControl(true, { nonNullable: true })
  });
  protected readonly labels = { code: 'Item code', name: 'Item name', unit: 'Unit', minStock: 'Minimum stock', openingQuantity: 'Opening quantity' };
  protected readonly store: CatalogStore<InventoryItem, InventoryItemInput>;

  constructor(inventory: InventoryService) {
    super();
    this.store = inventory.items;
  }

  override get canManage(): boolean {
    return this.permissions.hasAnyRole([UserRole.LabAdmin, UserRole.InventoryManager]);
  }

  stockStatus(item: InventoryItem): string {
    if (item.quantity <= 0) return 'Out of stock';
    return item.quantity <= item.minStock ? 'Low stock' : 'In stock';
  }

  protected override filters(): Record<string, unknown> {
    return { category: this.category || null, onlyLow: this.onlyLow || undefined };
  }

  protected override resetFilters(): void {
    this.category = '';
    this.onlyLow = false;
  }

  trackById(_index: number, item: InventoryItem): string {
    return item.id;
  }

  protected override formatError(key: string): string {
    return key === 'code' ? 'Use only letters, numbers and hyphens.' : 'Enter a number like 10 or 2.5.';
  }

  protected toForm(item: InventoryItem | null): Record<string, unknown> {
    return {
      code: item?.code ?? '', name: item?.name ?? '', category: item?.category ?? ITEM_CATEGORIES[0], unit: item?.unit ?? '',
      minStock: item ? String(item.minStock) : '', openingQuantity: '', isActive: item?.isActive ?? true
    };
  }

  protected fromForm(): InventoryItemInput {
    const value = this.form.getRawValue();
    return {
      ...value, code: value.code.trim(), name: value.name.trim(), unit: value.unit.trim(), minStock: +value.minStock, openingQuantity: +value.openingQuantity || 0
    };
  }
}
