import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { colorFor } from '../../shared/catalog/catalog-colors';
import { CODE_PATTERN, CatalogPage, required } from '../../shared/catalog/catalog-page';
import { PRICE_PATTERN, rupees } from '../../shared/catalog/money';
import { PickItem, pickItem } from '../../shared/components/lookup-picker.component';
import { LabPackage, PackageInput, PackageService } from './package.service';

const MAX_DAYS = 3650;

type Priced = { price: number | null };

const validDays = (control: AbstractControl): ValidationErrors | null => {
  const text = String(control.value ?? '').trim();
  return !text || (/^\d{1,4}$/.test(text) && +text >= 1 && +text <= MAX_DAYS) ? null : { days: true };
};

/** What the tests cost one by one, without the crumbs of adding decimals. */
const costOf = (tests: Priced[]): number => Math.round(tests.reduce((sum, test) => sum + (test.price ?? 0), 0) * 100) / 100;

@Component({
  selector: 'app-packages',
  standalone: false,
  templateUrl: './packages.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class PackagesComponent extends CatalogPage<LabPackage, PackageInput> {
  readonly rupees = rupees;
  readonly colorFor = colorFor;

  /** The tests ticked in the form. */
  chosen: PickItem[] = [];
  /** The tests of the package that is being edited; an inactive one can't be added, but may stay. */
  known: PickItem[] = [];

  readonly form = new FormGroup({
    code: new FormControl('', { nonNullable: true, validators: [
      required, Validators.maxLength(20), Validators.pattern(CODE_PATTERN)
    ] }),
    name: new FormControl('', { nonNullable: true, validators: [required, Validators.maxLength(150)] }),
    testIds: new FormControl<string[]>([], { nonNullable: true, validators: [Validators.required] }),
    price: new FormControl('', { nonNullable: true, validators: [required, Validators.pattern(PRICE_PATTERN)] }),
    validityDays: new FormControl('', { nonNullable: true, validators: [validDays] }),
    isActive: new FormControl(true, { nonNullable: true }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] })
  });
  protected readonly labels = {
    code: 'Package code', name: 'Package name', testIds: 'Tests', price: 'Package price', validityDays: 'Validity', description: 'Description'
  };

  constructor(
    protected readonly store: PackageService,
    route: ActivatedRoute,
    router: Router
  ) {
    super();
    this.openFormFromLink(route, router);
  }

  override openForm(item: LabPackage | null = null): void {
    this.known = (item?.tests ?? []).map(test => pickItem('tests', { ...test, hint: test.isActive ? null : 'Inactive' }));
    this.chosen = [...this.known];
    super.openForm(item);
  }

  toggle(test: PickItem): void {
    this.chosen = this.chosen.some(other => other.id === test.id) ? this.chosen.filter(other => other.id !== test.id) : [...this.chosen, test];
    const control = this.form.controls.testIds;
    control.setValue(this.chosen.map(other => other.id));
    control.markAsDirty();
    control.markAsTouched();
  }

  /** Under the price in the form: what the chosen tests cost without the package. */
  get priceHint(): string {
    const { price } = this.form.controls;
    const { chosen } = this;
    if (!chosen.length) return '';
    return price.value.trim() && price.valid
      ? this.comparison(Number(price.value), chosen)
      : `${rupees(costOf(chosen))} if taken separately`;
  }

  comparison(price: number, tests: Priced[]): string {
    const cost = costOf(tests);
    const gap = Math.round((cost - price) * 100) / 100;
    if (!gap) return 'Same price as the tests taken separately';
    if (gap < 0) return `${rupees(-gap)} more than the tests taken separately (${rupees(cost)})`;
    const percent = Math.floor(gap / cost * 100);
    return `Saves ${rupees(gap)}${percent ? ` (${percent}%)` : ''} on ${rupees(cost)}`;
  }

  testNames(item: LabPackage): string {
    return item.tests.map(test => test.name).join(', ');
  }

  /** Tests the lab no longer offers, though the package still has them. */
  stopped(item: LabPackage): string {
    return item.tests.filter(test => !test.isActive).map(test => test.name).join(', ');
  }

  trackById(_index: number, item: { id: string }): string {
    return item.id;
  }

  override errorFor(key: string): string {
    const message = super.errorFor(key);
    return message && key === 'testIds' ? 'Select at least one test.' : message;
  }

  protected override formatError(key: string): string {
    if (key === 'price') return 'Enter an amount like 999 or 999.50.';
    if (key === 'validityDays') return `Enter whole days, 1 to ${MAX_DAYS}.`;
    return super.formatError(key);
  }

  protected toForm(item: LabPackage | null): Record<string, unknown> {
    return {
      code: item?.code ?? '',
      name: item?.name ?? '',
      testIds: item?.tests.map(test => test.id) ?? [],
      price: item ? String(item.price) : '',
      validityDays: item?.validityDays ? String(item.validityDays) : '',
      isActive: item?.isActive ?? true,
      description: item?.description ?? ''
    };
  }

  protected fromForm(): PackageInput {
    const value = this.form.getRawValue();
    return {
      code: value.code.trim().toUpperCase(),
      name: value.name.trim(),
      testIds: value.testIds,
      price: Number(value.price),
      validityDays: value.validityDays.trim() ? Number(value.validityDays) : null,
      isActive: value.isActive,
      description: value.description.trim() || null
    };
  }
}
