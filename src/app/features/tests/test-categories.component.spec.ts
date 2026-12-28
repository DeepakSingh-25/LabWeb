import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { SharedModule } from '../../shared/shared.module';
import { TestCategoriesComponent } from './test-categories.component';
import { TestCategory, TestCategoryService } from './test-category.service';

describe('TestCategoriesComponent', () => {
  const part = <T>(data: T[], totalCount = data.length) => ({ data, totalCount });
  const hem: TestCategory = { id: '1', code: 'HEM', name: 'Hematology', description: 'CBC, ESR', isActive: true, testCount: 0 };
  const bio: TestCategory = { id: '2', code: 'BIO', name: 'Biochemistry', description: null, isActive: false, testCount: 2 };
  let fixture: ComponentFixture<TestCategoriesComponent>;
  let component: TestCategoriesComponent;
  let service: jasmine.SpyObj<TestCategoryService>;
  let toast: jasmine.SpyObj<ToastService>;
  let canManage: boolean;

  const page = () => fixture.nativeElement as HTMLElement;
  const start = () => {
    fixture = TestBed.createComponent(TestCategoriesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  };

  beforeEach(() => {
    canManage = true;
    service = jasmine.createSpyObj<TestCategoryService>('TestCategoryService', ['search', 'save', 'delete']);
    service.search.and.returnValue(of(part([bio, hem])));
    toast = jasmine.createSpyObj<ToastService>('ToastService', ['success', 'error', 'warning']);
    TestBed.configureTestingModule({
      declarations: [TestCategoriesComponent],
      imports: [SharedModule],
      providers: [
        provideRouter([]),
        { provide: TestCategoryService, useValue: service },
        { provide: ToastService, useValue: toast },
        { provide: PermissionService, useValue: { hasAnyRole: () => canManage } }
      ]
    });
  });

  it('should hide every change button from roles that can only look', () => {
    canManage = false;
    start();
    expect(page().querySelectorAll('.tile').length).toBe(2);
    expect(page().querySelector('.tile button, app-breadcrumb button')).toBeNull();
  });

  it('should tidy and save a new category, then fetch the list again', () => {
    start();
    service.save.and.callFake(input => of({ ...input, id: '3', testCount: 0 }));
    component.openForm();
    component.form.patchValue({ code: ' cli ', name: ' Clinical ' });
    component.save();

    expect(service.save).toHaveBeenCalledOnceWith({ code: 'CLI', name: 'Clinical', isActive: true, description: null }, undefined);
    expect(service.search).toHaveBeenCalledTimes(2);
    expect(component.formOpen).toBeFalse();
  });

  it('should point at the code when the API says that it is in use', () => {
    start();
    service.save.and.returnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { error: 'This category code is already in use.' } })));
    component.openForm();
    component.form.patchValue({ code: 'hem', name: 'Other' });
    component.save();
    expect(component.formOpen).toBeTrue();
    expect(component.errorFor('code')).toBe('Category code is already in use.');
    expect(component.errorFor('name')).toBe('');
    component.form.controls.code.setValue('CLI');
    expect(component.form.valid).toBeTrue();
  });

  it('should keep the form and its text when saving fails', () => {
    start();
    service.save.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    component.openForm();
    component.form.patchValue({ code: 'CLI', name: 'Clinical' });
    component.save();

    expect(component.formOpen).toBeTrue();
    expect(component.form.value.name).toBe('Clinical');
    expect(component.saving).toBeFalse();
    expect(toast.error).toHaveBeenCalled();
  });

  it('should delete only after the confirmation', () => {
    start();
    service.delete.and.returnValue(of({}));
    page().querySelector<HTMLButtonElement>('button[aria-label="Delete Hematology"]')!.click();
    fixture.detectChanges();
    expect(service.delete).not.toHaveBeenCalled();

    service.search.and.returnValue(of(part([bio])));
    page().querySelector<HTMLButtonElement>('.confirm-danger')!.click();
    expect(service.delete).toHaveBeenCalledOnceWith('1');
    expect(component.items).toEqual([bio]);
  });

  it('should not offer to delete a category that has tests', () => {
    start();
    page().querySelector<HTMLButtonElement>('button[aria-label="Delete Biochemistry"]')!.click();
    expect(component.deleting).toBeNull();
    expect(toast.warning).toHaveBeenCalledTimes(1);
  });
});
