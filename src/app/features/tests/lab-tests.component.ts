import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { CODE_PATTERN, CatalogPage, required } from '../../shared/catalog/catalog-page';
import { PRICE_PATTERN, rupees } from '../../shared/catalog/money';
import { CategoryLook, categoryLook } from './category-look';
import { LabTest, LabTestInput, LabTestService, SAMPLE_TYPES } from './lab-test.service';

type TimeUnit = 'hours' | 'days';

const MAX_DAYS = 90;

/** 48 hours reads better as 2 days; 24 hours is what labs say. */
const inDays = (hours: number): boolean => hours >= 48 && hours % 24 === 0;

const timeInRange = (group: AbstractControl): ValidationErrors | null => {
  const { time, timeUnit } = group.value as { time: string; timeUnit: TimeUnit };
  const amount = Number(time);
  if (!time.trim() || group.get('time')!.invalid) return null;
  return amount >= 1 && amount <= (timeUnit === 'days' ? MAX_DAYS : MAX_DAYS * 24) ? null : { time: true };
};

@Component({
  selector: 'app-lab-tests',
  standalone: false,
  templateUrl: './lab-tests.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class LabTestsComponent extends CatalogPage<LabTest, LabTestInput> {
  readonly sampleTypes = SAMPLE_TYPES;
  categoryFilter = '';

  readonly form = new FormGroup({
    code: new FormControl('', { nonNullable: true, validators: [
      required, Validators.maxLength(20), Validators.pattern(CODE_PATTERN)
    ] }),
    name: new FormControl('', { nonNullable: true, validators: [required, Validators.maxLength(150)] }),
    categoryId: new FormControl('', { nonNullable: true, validators: [required] }),
    sampleType: new FormControl('', { nonNullable: true, validators: [required] }),
    container: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(100)] }),
    price: new FormControl('', { nonNullable: true, validators: [required, Validators.pattern(PRICE_PATTERN)] }),
    time: new FormControl('', { nonNullable: true, validators: [Validators.pattern(/^\s*\d{1,4}\s*$/)] }),
    timeUnit: new FormControl<TimeUnit>('hours', { nonNullable: true }),
    isActive: new FormControl(true, { nonNullable: true }),
    preparation: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] })
  }, { validators: timeInRange });
  protected readonly labels = {
    code: 'Test code', name: 'Test name', categoryId: 'Category', sampleType: 'Sample type',
    container: 'Container', price: 'Price', time: 'Report time', preparation: 'Preparation'
  };

  constructor(
    protected readonly store: LabTestService,
    route: ActivatedRoute
  ) {
    super();
    // The category cards link here with their own id
    this.categoryFilter = route.snapshot.queryParamMap.get('category') ?? '';
  }

  look(test: LabTest): CategoryLook {
    return categoryLook({ code: test.categoryName, name: test.categoryName });
  }

  trackById(_index: number, test: LabTest): string {
    return test.id;
  }

  priceText(test: LabTest): string {
    return rupees(test.price);
  }

  timeText(hours: number): string {
    const [amount, unit] = inDays(hours) ? [hours / 24, 'day'] : [hours, 'hour'];
    return `${amount} ${unit}${amount === 1 ? '' : 's'}`;
  }

  deleteMessage(test: LabTest): string {
    const count = test.parameterCount;
    const what = count ? `The test and its ${count} ${count === 1 ? 'parameter' : 'parameters'}` : 'It';
    return `${what} will be removed for everyone in your lab. To only stop offering it, set it to Inactive instead.`;
  }

  protected override filters(): Record<string, unknown> {
    return { ...super.filters(), categoryId: this.categoryFilter || null };
  }

  protected override resetFilters(): void {
    super.resetFilters();
    this.categoryFilter = '';
  }

  override errorFor(key: string): string {
    if (key === 'time' && this.form.errors?.['time'] && this.form.controls.time.touched) {
      return `Enter a time from 1 hour to ${MAX_DAYS} days.`;
    }
    const message = super.errorFor(key);
    return message && ['categoryId', 'sampleType'].includes(key) ? message.replace('Enter', 'Select') : message;
  }

  protected override formatError(key: string): string {
    if (key === 'price') return 'Enter an amount like 350 or 350.50.';
    if (key === 'time') return 'Enter a whole number.';
    return super.formatError(key);
  }

  protected toForm(test: LabTest | null): Record<string, unknown> {
    const hours = test?.turnaroundHours;
    const days = !!hours && inDays(hours);
    return {
      code: test?.code ?? '',
      name: test?.name ?? '',
      categoryId: test?.categoryId ?? this.categoryFilter,
      sampleType: test?.sampleType ?? '',
      container: test?.container ?? '',
      price: test ? String(test.price) : '',
      time: hours ? String(days ? hours / 24 : hours) : '',
      timeUnit: days ? 'days' : 'hours',
      isActive: test?.isActive ?? true,
      preparation: test?.preparation ?? ''
    };
  }

  protected fromForm(): LabTestInput {
    const value = this.form.getRawValue();
    return {
      code: value.code.trim().toUpperCase(),
      name: value.name.trim(),
      categoryId: value.categoryId,
      sampleType: value.sampleType,
      container: value.container.trim() || null,
      price: Number(value.price),
      turnaroundHours: value.time.trim() ? Number(value.time) * (value.timeUnit === 'days' ? 24 : 1) : null,
      preparation: value.preparation.trim() || null,
      isActive: value.isActive
    };
  }
}
