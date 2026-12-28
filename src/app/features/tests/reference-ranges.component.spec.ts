import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { LookupItem, LookupService } from '../../shared/catalog/lookup.service';
import { pickItem } from '../../shared/components/lookup-picker.component';
import { SharedModule } from '../../shared/shared.module';
import { ApiService } from '../../core/services/api.service';
import { ParameterRanges, ReferenceRange, ReferenceRangeService, ageText } from './reference-range.service';
import { ReferenceRangesComponent } from './reference-ranges.component';
import { TestParameter } from './test-parameter.service';

describe('ageText', () => {
  it('should say ages the way people do', () => {
    const text = (ageFrom: number, ageTo: number | null, ageUnit: 'Days' | 'Months' | 'Years') => ageText({ ageFrom, ageTo, ageUnit });
    expect(text(0, null, 'Years')).toBe('All ages');
    expect(text(18, null, 'Years')).toBe('18 years and above');
    expect(text(0, 28, 'Days')).toBe('0 to 28 days');
    expect(text(0, 1, 'Years')).toBe('0 to 1 year');
    expect(text(1, 144, 'Months')).toBe('1 month to 12 years');
    expect(text(0, 144, 'Months')).toBe('0 to 12 years');
    expect(text(5, 5, 'Years')).toBe('5 years');
  });
});

describe('ReferenceRangesComponent', () => {
  const hb: TestParameter = {
    id: 'hb', testId: 'c', testName: 'Complete Blood Count', testCode: 'CBC', testIsActive: true, categoryName: 'Hematology', name: 'Hemoglobin', unit: 'g/dL', criticalLow: 7, criticalHigh: 20, isActive: true, rangeCount: 2
  };
  const rbc: TestParameter = { ...hb, id: 'rbc', name: 'RBC count', criticalLow: null, criticalHigh: null, rangeCount: 0 };
  const adult: ReferenceRange = {
    id: '1', parameterId: 'hb', name: 'Male, 18 years and above', gender: 'Male', ageFrom: 18, ageTo: null, ageUnit: 'Years',
    minValue: 13, maxValue: 17.5, criticalLow: null, criticalHigh: null
  };
  const newborn: ReferenceRange = {
    ...adult, id: '2', name: 'Everyone, 0 to 28 days', gender: 'All', ageFrom: 0, ageTo: 28, ageUnit: 'Days', minValue: null, criticalLow: 9
  };
  let fixture: ComponentFixture<ReferenceRangesComponent>;
  let component: ReferenceRangesComponent;
  let service: jasmine.SpyObj<ReferenceRangeService>;
  let rows: ParameterRanges[];
  let found: LookupItem[];
  let canManage: boolean;
  let query: Record<string, string>;

  const page = () => fixture.nativeElement as HTMLElement;
  const texts = (selector: string) => [...page().querySelectorAll(selector)].map(element => element.textContent!.trim());
  const start = () => {
    fixture = TestBed.createComponent(ReferenceRangesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  beforeEach(() => {
    rows = [{ parameter: hb, ranges: [newborn, adult] }, { parameter: rbc, ranges: [] }];
    found = [pickItem('test-parameters', { id: 'rbc', name: 'RBC count', hint: 'Complete Blood Count' })];
    canManage = true;
    query = {};
    service = jasmine.createSpyObj<ReferenceRangeService>('ReferenceRangeService', ['search', 'save', 'delete']);
    service.search.and.callFake(() => of({ data: rows, totalCount: rows.length }));
    TestBed.configureTestingModule({
      declarations: [ReferenceRangesComponent],
      imports: [SharedModule],
      providers: [
        provideRouter([]),
        { provide: ReferenceRangeService, useValue: service },
        { provide: LookupService, useValue: { find: () => of({ data: found, totalCount: found.length }) } },
        { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['success', 'error']) },
        { provide: PermissionService, useValue: { hasAnyRole: () => canManage } },
        { provide: ActivatedRoute, useFactory: () => ({ snapshot: { queryParamMap: convertToParamMap(query) } }) }
      ]
    });
  });

  it('should show every parameter, and which ones have no range', () => {
    start();
    expect(texts('.group h2')).toEqual(['Complete Blood Count']);
    expect(texts('.tile h3')).toEqual(['Hemoglobin', 'RBC count']);
    expect(texts('.range-text strong')).toEqual(['Up to 17.5', '13 – 17.5']);
    expect(texts('.range-critical')).toEqual(['Critical below 9']);
    expect(page().textContent).toContain('No normal range yet');
    expect(page().querySelector('.count')!.textContent).toContain('2 parameters');

    rows = [];
    component.missingOnly = true;
    component.load(1);
    fixture.detectChanges();
    expect(service.search.calls.mostRecent().args[0]).toEqual({ text: null, testId: null, parameterId: null, withoutRange: true, skip: 0, take: 12 });
    expect(page().textContent).toContain('Every parameter has a range');
  });

  it('should open on the parameter in the link', async () => {
    query = { parameter: 'rbc' };
    start();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(service.search.calls.mostRecent().args[0]['parameterId']).toBe('rbc');
    expect(texts('app-lookup')[1]).toContain('RBC count');
    component.clearFilters();
    expect(service.search.calls.mostRecent().args[0]['parameterId']).toBeNull();
  });

  it('should hide every change button from roles that can only look', () => {
    canManage = false;
    start();
    expect(page().querySelectorAll('.range-text').length).toBe(2);
    expect(page().querySelector('.tile button, app-breadcrumb button')).toBeNull();
  });

  it('should check ages and values against each other', () => {
    start();
    component.addRange('hb');
    const check = (values: object, key: string, message: string) => {
      component.form.reset();
      component.form.patchValue({ parameterId: 'hb', minValue: '13', maxValue: '17', ...values });
      component.form.markAllAsTouched();
      expect(component.errorFor(key)).withContext(JSON.stringify(values)).toBe(message);
      expect(component.form.valid).withContext(JSON.stringify(values)).toBe(!message);
    };
    check({}, 'maxValue', '');
    check({ minValue: '' }, 'maxValue', '');
    check({ minValue: '', maxValue: '' }, 'maxValue', 'Enter a minimum, a maximum or both.');
    check({ maxValue: '13' }, 'maxValue', 'Must be more than the minimum.');
    check({ ageFrom: '10', ageTo: '9' }, 'ageTo', "Can't be less than age from.");
    check({ ageFrom: '10', ageTo: '10' }, 'ageTo', '');
    check({ ageFrom: '151' }, 'ageFrom', 'Use at most 150 years.');
    check({ ageTo: '1800', ageUnit: 'Months' }, 'ageTo', '');
    check({ ageFrom: '1.5' }, 'ageFrom', 'Enter a whole number.');
    check({ criticalLow: '13' }, 'criticalLow', 'Must be below the normal range.');
    check({ criticalHigh: '20', criticalLow: '7' }, 'criticalHigh', '');
    check({ minValue: '', criticalHigh: '16' }, 'criticalHigh', 'Must be above the normal range.');
  });

  it('should save and stay open for the next range of the same parameter', () => {
    start();
    service.save.and.returnValue(of({ ...adult, id: '3', parameterId: 'rbc', name: 'Female, 18 years and above' }));
    component.addRange('rbc');
    fixture.detectChanges();
    component.form.patchValue({ gender: 'Female', ageFrom: '18', minValue: ' 3.8 ', maxValue: '4.8' });
    component.save(true);
    fixture.detectChanges();

    expect(service.save).toHaveBeenCalledOnceWith({
      parameterId: 'rbc', gender: 'Female', ageFrom: 18, ageTo: null, ageUnit: 'Years',
      minValue: 3.8, maxValue: 4.8, criticalLow: null, criticalHigh: null
    }, undefined);
    expect(service.search).toHaveBeenCalledTimes(2);
    expect(component.formOpen).toBeTrue();
    expect(component.form.getRawValue()).toEqual(jasmine.objectContaining({ parameterId: 'rbc', gender: 'All', ageFrom: '0', minValue: '' }));
  });

  it('should name the range before deleting it', () => {
    start();
    expect(component.deleteMessage(adult)).toContain('Male, 18 years and above (13 – 17.5 g/dL) will be removed from Hemoglobin');
  });

  it('should send a new lab to Test Parameters first', () => {
    rows = [];
    start();
    expect(page().textContent).toContain('Start with a parameter');
    expect(page().querySelector('a[href="/tests/parameters"]')).not.toBeNull();
  });

  it('should name a parameter once in the table, beside all its ranges', () => {
    start();
    component.layout.show(true);
    fixture.detectChanges();
    expect(texts('thead th')).toEqual(['Parameter', 'Test', 'Unit', 'For', 'Normal range', 'Critical', 'Action']);
    expect([...page().querySelectorAll('tbody tr')].map(row => row.children.length)).toEqual([7, 4, 4]);
    expect(page().querySelector('tbody td')!.getAttribute('rowspan')).toBe('2');
    expect(page().querySelector('tbody:last-child')!.textContent).toContain('No normal range yet');
    component.layout.show(false);
  });

  it('should put the ranges of a parameter in order of age, then gender', () => {
    const data = [{ parameter: hb, ranges: [adult, { ...adult, id: '4', gender: 'All' }, newborn] }];
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: ApiService, useValue: { post: () => of({ response: { data, totalCount: 1 } }) } }] });
    TestBed.inject(ReferenceRangeService).search({ text: null, skip: 0, take: 12 }).subscribe(answer =>
      expect(answer.data[0].ranges.map(range => range.id)).toEqual(['2', '4', '1']));
  });
});
