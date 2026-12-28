import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { UserRole } from '../../core/models/lims.models';
import { colorFor, initialsOf } from '../../shared/catalog/catalog-colors';
import { CatalogPage, CatalogStore, required } from '../../shared/catalog/catalog-page';
import { emailAddress } from '../../shared/catalog/email';
import { mobileDigits, mobileNumber, mobileText } from '../../shared/catalog/mobile';
import { InventoryService, Supplier, SupplierInput } from './inventory.service';

@Component({
  selector: 'app-suppliers',
  standalone: false,
  templateUrl: './suppliers.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class SuppliersComponent extends CatalogPage<Supplier, SupplierInput> {
  readonly colorFor = colorFor;
  readonly initialsOf = initialsOf;
  readonly mobileText = mobileText;

  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [required, Validators.maxLength(150)] }),
    contactPerson: new FormControl('', { nonNullable: true, validators: [required, Validators.maxLength(100)] }),
    mobileNo: new FormControl('', { nonNullable: true, validators: [required, mobileNumber] }),
    email: new FormControl('', { nonNullable: true, validators: [emailAddress, Validators.maxLength(256)] }),
    address: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] }),
    isActive: new FormControl(true, { nonNullable: true })
  });
  protected readonly labels = { name: 'Supplier name', contactPerson: 'Contact person', mobileNo: 'Mobile number', email: 'Email', address: 'Address' };
  protected readonly store: CatalogStore<Supplier, SupplierInput>;

  constructor(inventory: InventoryService) {
    super();
    this.store = inventory.suppliers;
  }

  override get canManage(): boolean {
    return this.permissions.hasAnyRole([UserRole.LabAdmin, UserRole.InventoryManager]);
  }

  trackById(_index: number, supplier: Supplier): string {
    return supplier.id;
  }

  protected override formatError(key: string): string {
    return key === 'mobileNo' ? 'Enter a 10 digit mobile number.' : 'Enter an email like sales@example.com.';
  }

  protected toForm(supplier: Supplier | null): Record<string, unknown> {
    return {
      name: supplier?.name ?? '', contactPerson: supplier?.contactPerson ?? '', mobileNo: supplier?.mobileNo ?? '', email: supplier?.email ?? '',
      address: supplier?.address ?? '', isActive: supplier?.isActive ?? true
    };
  }

  protected fromForm(): SupplierInput {
    const value = this.form.getRawValue();
    return {
      name: value.name.trim(), contactPerson: value.contactPerson.trim(), mobileNo: mobileDigits(value.mobileNo), email: value.email.trim() || null,
      address: value.address.trim() || null, isActive: value.isActive
    };
  }
}
