import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';

import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { LookupService } from '../../shared/catalog/lookup.service';
import { pickItem } from '../../shared/components/lookup-picker.component';
import { SharedModule } from '../../shared/shared.module';
import { LabPackage, PackageService, PackageTest } from './package.service';
import { PackagesComponent } from './packages.component';

describe('PackagesComponent', () => {
  const part = <T>(data: T[], totalCount = data.length) => ({ data, totalCount });
  const cbc: PackageTest = { id: 'c', code: 'CBC', name: 'Complete Blood Count', price: 350.1, isActive: true };
  const tsh: PackageTest = { id: 't', code: 'TSH', name: 'Thyroid', price: 400.2, isActive: true };
  const old: PackageTest = { id: 'o', code: 'OLD', name: 'Old test', price: 100, isActive: false };
  const full: LabPackage = {
    id: '1', code: 'PKG-FULL', name: 'Full Body', price: 600.3, validityDays: 30, description: null, isActive: true, tests: [old, tsh]
  };
  let fixture: ComponentFixture<PackagesComponent>;
  let component: PackagesComponent;
  let service: jasmine.SpyObj<PackageService>;
  let lookups: jasmine.SpyObj<LookupService>;
  let mayManage: boolean;

  const page = () => fixture.nativeElement as HTMLElement;
  const start = () => {
    fixture = TestBed.createComponent(PackagesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  beforeEach(() => {
    mayManage = true;
    service = jasmine.createSpyObj<PackageService>('PackageService', ['search', 'save', 'delete']);
    service.search.and.returnValue(of(part([full])));
    lookups = jasmine.createSpyObj<LookupService>('LookupService', ['find']);
    lookups.find.and.returnValue(of(part([pickItem('tests', cbc), pickItem('tests', tsh)])));
    TestBed.configureTestingModule({
      declarations: [PackagesComponent],
      imports: [SharedModule],
      providers: [
        provideRouter([]),
        { provide: PackageService, useValue: service },
        { provide: LookupService, useValue: lookups },
        { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['success', 'error']) },
        { provide: PermissionService, useValue: { hasAnyRole: () => mayManage } },
        { provide: ActivatedRoute, useValue: { queryParamMap: new BehaviorSubject(convertToParamMap({})), snapshot: {} } }
      ]
    });
  });

  it('should show the tests, the price, and a test that is no longer offered', () => {
    start();
    expect(page().textContent).toContain('PKG-FULL · 2 tests');
    expect(page().textContent).toContain('Old test, Thyroid');
    expect(page().textContent).toContain('No longer offered: Old test');
    expect(page().textContent).toContain('₹600.30');
    expect(page().textContent).toContain('Use within 30 days');
  });

  it('should compare the price with the tests taken separately', () => {
    start();
    expect(component.comparison(600.3, [cbc, tsh])).toBe('Saves ₹150 (19%) on ₹750.30');
    expect(component.comparison(750.3, [cbc, tsh])).toBe('Same price as the tests taken separately');
    expect(component.comparison(800.3, [cbc, tsh])).toBe('₹50 more than the tests taken separately (₹750.30)');
    expect(component.comparison(0, [{ ...cbc, price: 0 }])).toBe('Same price as the tests taken separately');
  });

  it('should show the tests of the package first, also one that is no longer offered', () => {
    const names = () => [...page().querySelectorAll('.picker-row')].map(row => row.textContent!.trim().split(' ')[0]);
    start();
    component.openForm();
    fixture.detectChanges();
    expect(names()).toEqual(['Complete', 'Thyroid']);
    component.closeForm();
    fixture.detectChanges();
    component.openForm(full);
    fixture.detectChanges();
    expect(names()).toEqual(['Old', 'Thyroid', 'Complete']);
    expect([...page().querySelectorAll<HTMLInputElement>('.picker-row input')].map(box => box.checked)).toEqual([true, true, false]);
  });

  it('should save the ticked tests with a price', () => {
    start();
    service.save.and.returnValue(of(full));
    component.openForm();
    component.form.patchValue({ code: ' pkg-new ', name: ' New ', price: '700' });
    component.save();
    expect(service.save).not.toHaveBeenCalled();
    expect(component.errorFor('testIds')).toBe('Select at least one test.');

    fixture.detectChanges();
    page().querySelectorAll<HTMLInputElement>('.picker-row input').forEach(box => box.click());
    fixture.detectChanges();
    expect(component.priceHint).toBe('Saves ₹50.30 (6%) on ₹750.30');
    expect(page().querySelector('.picker-count')!.textContent).toContain('2 selected');
    component.toggle(pickItem('tests', tsh));
    component.save();
    expect(service.save).toHaveBeenCalledOnceWith({
      code: 'PKG-NEW', name: 'New', testIds: ['c'], price: 700, validityDays: null, isActive: true, description: null
    }, undefined);
  });

  it('should not ask for the tests when the role may only look', () => {
    mayManage = false;
    start();
    expect(lookups.find).not.toHaveBeenCalled();
    expect(page().textContent).toContain('Full Body');
    expect(page().querySelector('[title="Edit"]')).toBeNull();
  });
});
