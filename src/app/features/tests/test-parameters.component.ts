import { ChangeDetectionStrategy, Component, ElementRef, ViewChild } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { CatalogPage, required } from '../../shared/catalog/catalog-page';
import { LookupItem } from '../../shared/catalog/lookup.service';
import { CategoryLook, categoryLook } from './category-look';
import { labValue, toNumber, valueText } from './lab-value';
import { TestParameter, TestParameterInput, TestParameterService } from './test-parameter.service';

/** Parameters of one test that stand together on the page. */
interface TestGroup {
  /** Any of them: each knows its test. */
  first: TestParameter;
  look: CategoryLook;
  parameters: TestParameter[];
}


const limitsInOrder = (group: AbstractControl): ValidationErrors | null => {
  const low = group.get('criticalLow')!;
  const high = group.get('criticalHigh')!;
  if (low.invalid || high.invalid || !low.value.trim() || !high.value.trim()) return null;
  return Number(high.value) > Number(low.value) ? null : { limits: true };
};

@Component({
  selector: 'app-test-parameters',
  standalone: false,
  templateUrl: './test-parameters.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class TestParametersComponent extends CatalogPage<TestParameter, TestParameterInput> {
  /** Offered while typing; any other unit can be typed as well. */
  readonly units = [
    '%', 'g/dL', 'mg/dL', 'µg/dL', 'ng/mL', 'pg/mL', 'pg', 'fL', 'g/L', 'mg/L', 'mmol/L', 'mEq/L', 'µmol/L',
    'IU/L', 'U/L', 'µIU/mL', 'mIU/mL', 'million/µL', '/µL', '/HPF', 'mm/hr', 'seconds', 'ratio'
  ];
  readonly limitText = valueText;
  testFilter = '';
  /** The test chosen in the filter. */
  filterTest: LookupItem | null = null;

  readonly form = new FormGroup({
    testId: new FormControl('', { nonNullable: true, validators: [required] }),
    name: new FormControl('', { nonNullable: true, validators: [required, Validators.maxLength(100)] }),
    unit: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(30)] }),
    criticalLow: new FormControl('', { nonNullable: true, validators: [labValue] }),
    criticalHigh: new FormControl('', { nonNullable: true, validators: [labValue] }),
    isActive: new FormControl(true, { nonNullable: true })
  }, { validators: limitsInOrder });
  protected readonly labels = {
    testId: 'Test', name: 'Parameter name', unit: 'Unit', criticalLow: 'Critical low', criticalHigh: 'Critical high'
  };

  private addTo = '';
  private nameInput: HTMLInputElement | undefined;

  /** With the test already chosen, typing starts at the name. */
  @ViewChild('nameField') set nameField(field: ElementRef<HTMLInputElement> | undefined) {
    this.nameInput = field?.nativeElement;
    if (this.form.controls.testId.value) this.nameInput?.focus();
  }

  constructor(
    protected readonly store: TestParameterService,
    route: ActivatedRoute
  ) {
    super();
    // The test cards link here with their own id
    this.testFilter = route.snapshot.queryParamMap.get('test') ?? '';
    // Another test may take a name that this one refused
    this.form.controls.testId.valueChanges.subscribe(() => this.form.controls.name.updateValueAndValidity());
  }

  override pageSize = 24;

  /** What is on the page, under the test it belongs to. The API sends the parameters of a test together. */
  get groups(): TestGroup[] {
    const groups: TestGroup[] = [];
    for (const parameter of this.items) {
      const last = groups.at(-1);
      if (last?.first.testId === parameter.testId) last.parameters.push(parameter);
      else groups.push({ first: parameter, look: categoryLook({ code: parameter.categoryName, name: parameter.categoryName }), parameters: [parameter] });
    }
    return groups;
  }

  /** The chosen test, when it has nothing to show because nobody has added anything yet. */
  get emptyTest(): LookupItem | null {
    return this.testFilter && !this.searchTerm.trim() && !this.statusFilter ? this.filterTest : null;
  }

  trackGroup(_index: number, group: TestGroup): string {
    return group.first.testId;
  }

  trackById(_index: number, parameter: TestParameter): string {
    return parameter.id;
  }

  addParameter(testId = this.testFilter): void {
    this.addTo = testId;
    this.openForm();
  }

  deleteMessage(parameter: TestParameter): string {
    const count = parameter.rangeCount;
    const what = count ? `The parameter and its ${count} normal ${count === 1 ? 'range' : 'ranges'}` : 'It';
    return `${what} will be removed from ${parameter.testName} for everyone in your lab. To only stop using it, set it to Inactive instead.`;
  }

  protected override filters(): Record<string, unknown> {
    return { ...super.filters(), testId: this.testFilter || null };
  }

  protected override resetFilters(): void {
    super.resetFilters();
    this.testFilter = '';
  }

  override errorFor(key: string): string {
    const control = this.form.get(key);
    if (key === 'criticalHigh' && control?.touched && this.form.errors?.['limits']) return 'Must be more than critical low.';
    if (key === 'name' && control?.touched && control.errors?.['taken']) return 'This test already has this parameter.';
    if (key === 'testId') return super.errorFor(key) && 'Select a test.';
    return super.errorFor(key);
  }

  protected override formatError(): string {
    return 'Enter a number like 7 or 7.5.';
  }

  protected override startNext(): void {
    this.addTo = this.form.controls.testId.value;
    super.startNext();
    this.nameInput?.focus();
  }

  protected toForm(parameter: TestParameter | null): Record<string, unknown> {
    return {
      testId: parameter?.testId ?? this.addTo,
      name: parameter?.name ?? '',
      unit: parameter?.unit ?? '',
      criticalLow: String(parameter?.criticalLow ?? ''),
      criticalHigh: String(parameter?.criticalHigh ?? ''),
      isActive: parameter?.isActive ?? true
    };
  }

  protected fromForm(): TestParameterInput {
    const value = this.form.getRawValue();
    return {
      testId: value.testId,
      name: value.name.trim(),
      unit: value.unit.trim() || null,
      criticalLow: toNumber(value.criticalLow),
      criticalHigh: toNumber(value.criticalHigh),
      isActive: value.isActive
    };
  }
}
