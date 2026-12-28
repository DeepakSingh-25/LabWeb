import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { Part } from './api-data';
import { PagedList } from './paged-list';

interface Row { id: string; }

@Component({
  selector: 'app-rows',
  standalone: false,
  template: '<p>{{ items.length }} of {{ total }}</p><b *ngIf="dialog">{{ dialog }}</b>',
  changeDetection: ChangeDetectionStrategy.Eager
})
class RowsComponent extends PagedList<Row> {
  answers: Observable<Part<Row>>[] = [];
  asked: [string | null, number][] = [];

  protected fetchPart(text: string | null, skip: number): Observable<Part<Row>> {
    this.asked.push([text, skip]);
    return this.answers.shift() ?? of({ data: [{ id: 'a' }, { id: 'b' }], totalCount: 5 });
  }
}

describe('PagedList', () => {
  let fixture: ComponentFixture<RowsComponent>;
  let page: RowsComponent;
  let toast: jasmine.SpyObj<ToastService>;

  beforeEach(() => {
    toast = jasmine.createSpyObj('ToastService', ['success', 'error']);
    TestBed.configureTestingModule({
      declarations: [RowsComponent],
      providers: [{ provide: ToastService, useValue: toast }, { provide: PermissionService, useValue: { hasAnyRole: () => true } }]
    });
    fixture = TestBed.createComponent(RowsComponent);
    page = fixture.componentInstance;
  });

  it('should draw an answer that comes later, without being asked to', async () => {
    const later = new Subject<Part<Row>>();
    page.answers = [later];
    fixture.autoDetectChanges();
    await fixture.whenStable();
    later.next({ data: [{ id: 'a' }], totalCount: 1 });
    later.complete();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('1 of 1');
  });

  it('should ignore an older search that answers last', () => {
    fixture.detectChanges();
    const slow = new Subject<Part<Row>>();
    page.answers = [slow, of({ data: [{ id: 'new' }], totalCount: 1 })];
    page.searchTerm = 'ol';
    page.load();
    page.searchTerm = ' old ';
    page.load();
    slow.next({ data: [{ id: 'x' }], totalCount: 9 });
    expect(page.items).toEqual([{ id: 'new' }]);
    expect(page.asked.at(-1)).toEqual(['old', 0]);
    expect(page.narrowed).toBeTrue();
  });

  it('should fetch only the page that is asked for', () => {
    fixture.detectChanges();
    page.answers = [of({ data: [{ id: 'z' }], totalCount: 40 })];
    page.goTo(3);
    expect(page.asked.at(-1)).toEqual([null, 24]);
    expect(page.items).toEqual([{ id: 'z' }]);
    // Row 25 is on the first page of 48
    page.resize(48);
    expect(page.page).toBe(1);
    page.resize(12);
    expect(page.asked.at(-1)).toEqual([null, 0]);
  });

  it('should go back a page when the last one is empty now', () => {
    fixture.detectChanges();
    page.answers = [of({ data: [], totalCount: 24 }), of({ data: [{ id: 'y' }], totalCount: 24 })];
    page.load(3);
    expect(page.page).toBe(2);
    expect(page.asked.at(-1)).toEqual([null, 12]);
    expect(page.items).toEqual([{ id: 'y' }]);
  });

  it('should close the dialog and fetch the list again after a change', () => {
    fixture.detectChanges();
    page.open('edit', page.items[0]);
    page.run(of('BK-1'), answer => `${answer} was saved.`);
    expect(page.dialog).toBe('');
    expect(toast.success).toHaveBeenCalledOnceWith('BK-1 was saved.', 'Saved');
    expect(page.asked.length).toBe(2);
  });

  it('should keep the dialog open when a change is refused, and say so when nobody answered', () => {
    fixture.detectChanges();
    page.open('edit', page.items[0]);
    page.run(throwError(() => new HttpErrorResponse({ status: 409 })), 'Saved.');
    expect(page.dialog).toBe('edit');
    expect(page.busy).toBeFalse();
    // errorInterceptor already showed what the API said
    expect(toast.error).not.toHaveBeenCalled();
    page.run(throwError(() => new HttpErrorResponse({ status: 0 })), 'Saved.');
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(page.dialog).toBe('edit');
  });
});
