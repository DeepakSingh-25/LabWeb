import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { ApiService } from '../../core/services/api.service';
import { AnalyticsTableModule } from './analytics-table.module';
import { AnalyticsComponent } from './analytics.component';
import { toCsv } from './report-table';

describe('Analytics', () => {
  it('should keep commas and quotes in one cell, and not let a text run as a formula', () => {
    const csv = toCsv([{ key: 'name', label: 'Name' }, { key: 'due', label: 'Due' }], [{ name: '=HYPERLINK("x"), Rao', due: -5 }, { name: 'Asha', due: null }]);
    expect(csv).toBe('Name,Due\r\n"\'=HYPERLINK(""x""), Rao",-5\r\nAsha,');
  });

  it('should leave the money out for a role that does not get it', () => {
    const api = jasmine.createSpyObj('ApiService', ['get']);
    const row = { doctorId: 'd', doctorName: 'Meera Rao', hospital: null, bookings: 3, revenue: null, lastBooking: '2026-12-24' };
    const total = { ...row, doctorName: '', bookings: 70 };
    api.get.and.returnValue(of({ response: { data: [row, { ...row, bookings: 4 }], totalCount: 40, total } }));
    TestBed.configureTestingModule({
      imports: [AnalyticsTableModule],
      providers: [{ provide: ApiService, useValue: api }, { provide: ActivatedRoute, useValue: { snapshot: { data: { report: 'referrals' } } } }]
    });
    const fixture = TestBed.createComponent(AnalyticsComponent);
    fixture.detectChanges();
    const text = fixture.nativeElement.querySelector('table').textContent;
    expect(text).toContain('Dr. Meera Rao');
    expect(text).toContain('24 Dec 2026');
    expect(text).not.toContain('Billed');
    expect(fixture.nativeElement.querySelector('tbody tr:last-child').textContent).toContain('70');
    expect(api.get.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({ skip: 0, take: 25 }));
    // The next page is of the dates on screen, not of those being typed
    fixture.componentInstance.from = '2020-01-01';
    fixture.componentInstance.goTo(2);
    expect(api.get.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({ skip: 25, take: 25 }));
    expect(api.get.calls.mostRecent().args[1].from).not.toBe('2020-01-01');
  });
});
