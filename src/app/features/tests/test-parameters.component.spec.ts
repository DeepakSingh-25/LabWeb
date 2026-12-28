import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { LookupService } from '../../shared/catalog/lookup.service';
import { pickItem } from '../../shared/components/lookup-picker.component';
import { SharedModule } from '../../shared/shared.module';
import { TestParameter, TestParameterService } from './test-parameter.service';
import { TestParametersComponent } from './test-parameters.component';

describe('TestParametersComponent', () => {
  const part = <T>(data: T[], totalCount = data.length) => ({ data, totalCount });
  const lipid = pickItem('tests', { id: 'l', code: 'LIPID', name: 'Lipid Profile' });
  const rbc: TestParameter = {
    id: '1', testId: 'c', testName: 'Complete Blood Count', testCode: 'CBC', testIsActive: true, categoryName: 'Hematology', name: 'RBC', unit: 'million/µL', criticalLow: null, criticalHigh: null, isActive: true, rangeCount: 0
  };
  const hb: TestParameter = { ...rbc, id: '2', name: 'Hemoglobin', unit: 'g/dL', criticalLow: 7, criticalHigh: 20.5 };
  let fixture: ComponentFixture<TestParametersComponent>;
  let component: TestParametersComponent;
  let service: jasmine.SpyObj<TestParameterService>;
  let canManage: boolean;
  let query: Record<string, string>;

  const page = () => fixture.nativeElement as HTMLElement;
  const names = () => [...page().querySelectorAll('.tile h3')].map(heading => heading.textContent);
  const start = () => {
    fixture = TestBed.createComponent(TestParametersComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  beforeEach(() => {
    canManage = true;
    query = {};
    service = jasmine.createSpyObj<TestParameterService>('TestParameterService', ['search', 'save', 'delete']);
    service.search.and.returnValue(of(part([rbc, hb])));
    TestBed.configureTestingModule({
      declarations: [TestParametersComponent],
      imports: [SharedModule],
      providers: [
        provideRouter([]),
        { provide: TestParameterService, useValue: service },
        { provide: LookupService, useValue: { find: () => of(part([lipid])) } },
        { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['success', 'error']) },
        { provide: PermissionService, useValue: { hasAnyRole: () => canManage } },
        { provide: ActivatedRoute, useFactory: () => ({ snapshot: { queryParamMap: convertToParamMap(query) } }) }
      ]
    });
  });

  it('should group parameters under their test, in the order they were added', () => {
    start();
    expect(page().querySelectorAll('.group').length).toBe(1);
    expect(names()).toEqual(['RBC', 'Hemoglobin']);
    expect(page().textContent).toContain('Critical below 7');
    expect(page().textContent).toContain('Critical above 20.5');
    expect(page().textContent).toContain('No critical limits');
    expect(component.limitText(1000000)).toBe('10,00,000');
    expect(component.limitText(0.0125)).toBe('0.0125');
  });

  it('should invite the first parameter of the test in the link', async () => {
    query = { test: 'l' };
    service.search.and.returnValue(of(part<TestParameter>([])));
    start();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(service.search.calls.mostRecent().args[0]).toEqual({ text: null, isActive: null, testId: 'l', skip: 0, take: 24 });
    expect(page().textContent).toContain('Lipid Profile has no parameters yet');
    component.addParameter();
    expect(component.form.value.testId).toBe('l');
  });

  it('should hide every change button from roles that can only look', () => {
    canManage = false;
    start();
    expect(names().length).toBe(2);
    expect(page().querySelector('.tile button, .group button, app-breadcrumb button')).toBeNull();
  });

  it('should show a name that the test already has, until another test is chosen', () => {
    start();
    service.save.and.returnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { error: 'This test already has a parameter with this name.' } })));
    component.addParameter('c');
    component.form.patchValue({ name: ' hemoglobin ' });
    component.save();
    expect(component.errorFor('name')).toBe('This test already has this parameter.');
    component.form.patchValue({ testId: 'l' });
    expect(component.form.valid).toBeTrue();
  });

  it('should refuse bad limits, but allow zero and minus', () => {
    start();
    component.addParameter('l');
    component.form.patchValue({ name: 'Base Excess' });
    const { criticalLow, criticalHigh } = component.form.controls;
    criticalHigh.markAsTouched();
    for (const [low, high, valid] of [
      ['-10', '0', true], ['5', '5', false], ['10', '9', false], ['', '9', true], ['abc', '', false], ['1.23456', '', false]
    ] as const) {
      criticalLow.setValue(low);
      criticalHigh.setValue(high);
      expect(component.form.valid).withContext(`${low} to ${high}`).toBe(valid);
    }
    criticalLow.setValue('10');
    criticalHigh.setValue('9');
    expect(component.errorFor('criticalHigh')).toBe('Must be more than critical low.');
  });

  it('should save numbers and stay open for the next parameter of the same test', () => {
    start();
    service.save.and.callFake(input => of({ ...rbc, ...input, id: '3' }));
    component.addParameter('c');
    fixture.detectChanges();
    component.form.patchValue({ name: ' Platelets ', unit: '/µL', criticalLow: '20000', criticalHigh: '' });
    component.save(true);
    fixture.detectChanges();

    expect(service.save).toHaveBeenCalledOnceWith({
      testId: 'c', name: 'Platelets', unit: '/µL', criticalLow: 20000, criticalHigh: null, isActive: true
    }, undefined);
    expect(service.search).toHaveBeenCalledTimes(2);
    expect(component.formOpen).toBeTrue();
    expect(component.form.value).toEqual(jasmine.objectContaining({ testId: 'c', name: '', unit: '', criticalLow: '' }));
    expect(component.form.dirty).toBeFalse();
  });

  it('should say that the ranges of a parameter go with it', () => {
    start();
    expect(component.deleteMessage({ ...hb, rangeCount: 2 })).toContain('The parameter and its 2 normal ranges will be removed');
    expect(component.deleteMessage(hb)).toContain('It will be removed');
  });

  it('should send a new lab to Test Master first', () => {
    service.search.and.returnValue(of(part<TestParameter>([])));
    start();
    expect(page().textContent).toContain('No parameters yet');
    expect(page().querySelector('a[href="/tests/master"]')).not.toBeNull();
  });
});
