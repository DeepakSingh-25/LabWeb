import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { LookupItem, LookupService } from '../../shared/catalog/lookup.service';
import { pickItem } from '../../shared/components/lookup-picker.component';
import { SharedModule } from '../../shared/shared.module';
import { LabTest, LabTestService } from './lab-test.service';
import { LabTestsComponent } from './lab-tests.component';

describe('LabTestsComponent', () => {
  const part = <T>(data: T[], totalCount = data.length) => ({ data, totalCount });
  const cbc: LabTest = {
    id: '1', code: 'CBC', name: 'Complete Blood Count', categoryId: 'h', categoryName: 'Hematology', sampleType: 'Whole Blood',
    container: 'EDTA tube', price: 1350.5, turnaroundHours: 6, preparation: null, isActive: true, parameterCount: 3
  };
  const culture: LabTest = {
    ...cbc, id: '2', code: 'CUL', name: 'Culture', categoryId: 'o', categoryName: 'Old department', price: 800, turnaroundHours: 72
  };
  let fixture: ComponentFixture<LabTestsComponent>;
  let component: LabTestsComponent;
  let service: jasmine.SpyObj<LabTestService>;
  let category: LookupItem[];
  let query: Record<string, string>;

  const page = () => fixture.nativeElement as HTMLElement;
  const start = () => {
    fixture = TestBed.createComponent(LabTestsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  beforeEach(() => {
    category = [pickItem('test-categories', { id: 'o', code: 'OLD', name: 'Old department' })];
    query = {};
    service = jasmine.createSpyObj<LabTestService>('LabTestService', ['search', 'save', 'delete']);
    service.search.and.returnValue(of(part([cbc, culture])));
    TestBed.configureTestingModule({
      declarations: [LabTestsComponent],
      imports: [SharedModule],
      providers: [
        provideRouter([]),
        { provide: LabTestService, useValue: service },
        { provide: LookupService, useValue: { find: () => of(part(category)) } },
        { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['success', 'error']) },
        { provide: PermissionService, useValue: { hasAnyRole: () => true } },
        { provide: ActivatedRoute, useFactory: () => ({ snapshot: { queryParamMap: convertToParamMap(query) } }) }
      ]
    });
  });

  it('should show price and report time the way people say them', () => {
    start();
    expect(page().textContent).toContain('₹1,350.50');
    expect(page().textContent).toContain('Report in 6 hours');
    expect(page().textContent).toContain('Report in 3 days');
  });

  it('should say that the parameters of a test go with it', () => {
    start();
    expect(component.deleteMessage(cbc)).toContain('The test and its 3 parameters will be removed');
    expect(component.deleteMessage({ ...cbc, parameterCount: 0 })).toContain('It will be removed');
  });

  it('should open on the category in the link, unless it no longer exists', async () => {
    query = { category: 'o' };
    start();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(service.search.calls.mostRecent().args[0]['categoryId']).toBe('o');
    expect(page().querySelector('app-lookup')!.textContent).toContain('Old department');
    component.openForm();
    expect(component.form.value.categoryId).toBe('o');

    category = [];
    start();
    await fixture.whenStable();
    expect(component.categoryFilter).toBe('');
  });

  it('should send numbers, with days turned into hours', () => {
    start();
    service.save.and.returnValue(of({ ...cbc, id: '3' }));
    component.openForm();
    component.form.patchValue({
      code: 'esr', name: 'ESR', categoryId: 'h', sampleType: 'Whole Blood', price: ' 120.50 ', time: '2', timeUnit: 'days'
    });
    component.save();

    expect(service.save).toHaveBeenCalledOnceWith({
      code: 'ESR', name: 'ESR', categoryId: 'h', sampleType: 'Whole Blood', container: null,
      price: 120.5, turnaroundHours: 48, preparation: null, isActive: true
    }, undefined);
  });

  it('should refuse bad amounts and times', () => {
    start();
    component.openForm();
    const { price, time, timeUnit } = component.form.controls;
    for (const bad of ['', '-5', '1.234', 'abc']) {
      price.setValue(bad);
      expect(price.valid).withContext(bad).toBeFalse();
    }
    price.setValue('0');
    expect(price.valid).toBeTrue();

    time.markAsTouched();
    timeUnit.setValue('days');
    time.setValue('91');
    expect(component.errorFor('time')).toBe('Enter a time from 1 hour to 90 days.');
    time.setValue('0');
    expect(component.errorFor('time')).not.toBe('');
    time.setValue('90');
    expect(component.errorFor('time')).toBe('');
  });

  it('should send a new lab to the categories first', () => {
    service.search.and.returnValue(of(part([])));
    start();
    expect(page().textContent).toContain('Add the category first');
    expect(page().querySelector('a[href="/tests/categories"]')).not.toBeNull();
  });
});
