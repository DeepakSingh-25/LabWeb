import { ChangeDetectionStrategy, Component, ElementRef, ViewChild } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { CatalogPage, required } from '../../shared/catalog/catalog-page';
import { LookupItem } from '../../shared/catalog/lookup.service';
import { CategoryLook, categoryLook } from './category-look';
import { labValue, toNumber, valueText } from './lab-value';
import {
  AGE_UNITS, AgeUnit, DAYS_IN, GENDERS, Gender, ParameterRanges, ReferenceRange, ReferenceRangeInput, ReferenceRangeService
} from './reference-range.service';
import { TestParameter } from './test-parameter.service';

/** Parameters of one test that stand together on the page. */
interface TestGroup {
  /** Any of them: each knows its test. */
  first: TestParameter;
  look: CategoryLook;
  cards: ParameterRanges[];
}

const MAX_AGE_YEARS = 150;

/** What is wrong between fields, as a message for the field that has to change. */
const betweenFields = (group: AbstractControl): ValidationErrors | null => {
  const text = group.value as Record<string, string>;
  // An unreadable number has its own message
  const read = (key: string): number | null => group.get(key)!.valid ? toNumber(text[key]) : null;
  const errors: Record<string, string> = {};

  const from = read('ageFrom');
  const to = read('ageTo');
  const maxAge = MAX_AGE_YEARS * DAYS_IN.Years / DAYS_IN[text['ageUnit'] as AgeUnit];
  if (from !== null && from > maxAge) errors['ageFrom'] = `Use at most ${MAX_AGE_YEARS} years.`;
  if (to !== null && to > maxAge) errors['ageTo'] = `Use at most ${MAX_AGE_YEARS} years.`;
  else if (from !== null && to !== null && to < from) errors['ageTo'] = "Can't be less than age from.";

  const min = read('minValue');
  const max = read('maxValue');
  if (!text['minValue'].trim() && !text['maxValue'].trim()) errors['maxValue'] = 'Enter a minimum, a maximum or both.';
  else if (min !== null && max !== null && max <= min) errors['maxValue'] = 'Must be more than the minimum.';

  const low = read('criticalLow');
  const high = read('criticalHigh');
  const bottom = min ?? max;
  const top = max ?? min;
  if (low !== null && bottom !== null && low >= bottom) errors['criticalLow'] = 'Must be below the normal range.';
  if (high !== null && top !== null && high <= top) errors['criticalHigh'] = 'Must be above the normal range.';

  return Object.keys(errors).length ? errors : null;
};

@Component({
  selector: 'app-reference-ranges',
  standalone: false,
  templateUrl: './reference-ranges.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class ReferenceRangesComponent extends CatalogPage<ReferenceRange, ReferenceRangeInput, ParameterRanges> {
  readonly genders = GENDERS;
  readonly ageUnits = AGE_UNITS;
  testFilter = '';
  parameterFilter = '';
  missingOnly = false;
  /** The parameter chosen in the form. */
  chosenParameter: LookupItem | null = null;

  readonly form = new FormGroup({
    parameterId: new FormControl('', { nonNullable: true, validators: [required] }),
    gender: new FormControl<Gender>('All', { nonNullable: true }),
    ageFrom: new FormControl('0', { nonNullable: true, validators: [required, Validators.pattern(/^\s*\d{1,5}\s*$/)] }),
    ageTo: new FormControl('', { nonNullable: true, validators: [Validators.pattern(/^\s*\d{1,5}\s*$/)] }),
    ageUnit: new FormControl<AgeUnit>('Years', { nonNullable: true }),
    minValue: new FormControl('', { nonNullable: true, validators: [labValue] }),
    maxValue: new FormControl('', { nonNullable: true, validators: [labValue] }),
    criticalLow: new FormControl('', { nonNullable: true, validators: [labValue] }),
    criticalHigh: new FormControl('', { nonNullable: true, validators: [labValue] })
  }, { validators: betweenFields });
  protected readonly labels = {
    parameterId: 'Parameter', ageFrom: 'Age', ageTo: 'Age', minValue: 'Minimum', maxValue: 'Maximum',
    criticalLow: 'Critical low', criticalHigh: 'Critical high'
  };

  private addTo = '';
  private genderSelect: HTMLSelectElement | undefined;

  /** With the parameter already chosen, the first thing to decide is the gender. */
  @ViewChild('genderField') set genderField(field: ElementRef<HTMLSelectElement> | undefined) {
    this.genderSelect = field?.nativeElement;
    if (this.form.controls.parameterId.value) this.genderSelect?.focus();
  }

  constructor(
    protected readonly store: ReferenceRangeService,
    route: ActivatedRoute
  ) {
    super();
    // The parameter cards link here with their own id
    this.parameterFilter = route.snapshot.queryParamMap.get('parameter') ?? '';
  }

  /** Every parameter under its test, also those that still need a range. The API sends the parameters of a test together. */
  get groups(): TestGroup[] {
    const groups: TestGroup[] = [];
    for (const card of this.items) {
      const { parameter } = card;
      const last = groups.at(-1);
      if (last?.first.testId === parameter.testId) last.cards.push(card);
      else groups.push({ first: parameter, look: categoryLook({ code: parameter.categoryName, name: parameter.categoryName }), cards: [card] });
    }
    return groups;
  }

  /** Nothing to show because nothing is left to do. */
  get allHaveRanges(): boolean {
    return this.missingOnly && !this.searchTerm.trim() && !this.testFilter && !this.parameterFilter;
  }

  /** The rows of the table: one for each range, or one that says there is none. */
  rowsOf(card: ParameterRanges): (ReferenceRange | null)[] {
    return card.ranges.length ? card.ranges : [null];
  }

  rangeText({ minValue, maxValue }: ReferenceRange): string {
    if (minValue === null) return `Up to ${valueText(maxValue!)}`;
    return maxValue === null ? `${valueText(minValue)} or more` : `${valueText(minValue)} – ${valueText(maxValue)}`;
  }

  /** "Critical below 7, above 20", or nothing. */
  criticalText({ criticalLow, criticalHigh }: { criticalLow: number | null; criticalHigh: number | null }): string {
    const parts = [
      criticalLow === null ? '' : `below ${valueText(criticalLow)}`,
      criticalHigh === null ? '' : `above ${valueText(criticalHigh)}`
    ].filter(Boolean);
    return parts.length ? `Critical ${parts.join(', ')}` : '';
  }

  deleteMessage(range: ReferenceRange): string {
    const parameter = this.items.find(card => card.parameter.id === range.parameterId)?.parameter;
    const unit = parameter?.unit ? ` ${parameter.unit}` : '';
    return `${range.name} (${this.rangeText(range)}${unit}) will be removed from ${parameter?.name ?? 'this parameter'} for everyone in your lab.`;
  }

  trackGroup(_index: number, group: TestGroup): string {
    return group.first.testId;
  }

  trackCard(_index: number, card: ParameterRanges): string {
    return card.parameter.id;
  }

  trackById(_index: number, item: { id: string }): string {
    return item.id;
  }

  override openForm(range: ReferenceRange | null = null): void {
    this.chosenParameter = null;
    super.openForm(range);
  }

  /** The parameters to choose from are those of the test. */
  testChanged(): void {
    this.parameterFilter = '';
    this.filtersChanged();
  }

  addRange(parameterId = this.parameterFilter): void {
    this.addTo = parameterId;
    this.openForm();
  }

  protected override filters(): Record<string, unknown> {
    return { testId: this.testFilter || null, parameterId: this.parameterFilter || null, withoutRange: this.missingOnly || undefined };
  }

  protected override resetFilters(): void {
    this.testFilter = '';
    this.parameterFilter = '';
    this.missingOnly = false;
  }

  override errorFor(key: string): string {
    if (key === 'parameterId') return super.errorFor(key) && 'Select a parameter.';
    return super.errorFor(key) || (this.form.get(key)?.touched && this.form.errors?.[key]) || '';
  }

  protected override formatError(key: string): string {
    return key.startsWith('age') ? 'Enter a whole number.' : 'Enter a number like 13 or 13.5.';
  }

  protected override startNext(): void {
    this.addTo = this.form.controls.parameterId.value;
    super.startNext();
    this.genderSelect?.focus();
  }

  protected toForm(range: ReferenceRange | null): Record<string, unknown> {
    return {
      parameterId: range?.parameterId ?? this.addTo,
      gender: range?.gender ?? 'All',
      ageFrom: String(range?.ageFrom ?? 0),
      ageTo: String(range?.ageTo ?? ''),
      ageUnit: range?.ageUnit ?? 'Years',
      minValue: String(range?.minValue ?? ''),
      maxValue: String(range?.maxValue ?? ''),
      criticalLow: String(range?.criticalLow ?? ''),
      criticalHigh: String(range?.criticalHigh ?? '')
    };
  }

  protected fromForm(): ReferenceRangeInput {
    const value = this.form.getRawValue();
    return {
      parameterId: value.parameterId,
      gender: value.gender,
      ageFrom: Number(value.ageFrom),
      ageTo: toNumber(value.ageTo),
      ageUnit: value.ageUnit,
      minValue: toNumber(value.minValue),
      maxValue: toNumber(value.maxValue),
      criticalLow: toNumber(value.criticalLow),
      criticalHigh: toNumber(value.criticalHigh)
    };
  }
}
