import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { LookupItem, LookupService } from '../catalog/lookup.service';
import { SharedModule } from '../shared.module';
import { pickItem } from './lookup-picker.component';

@Component({
  selector: 'app-field-host',
  standalone: false,
  template: `<app-lookup inputId="doctor" label="Doctor" kind="doctors" none="Self" [noneValue]="null" prefix="Dr. " [formControl]="control" (itemChange)="item = $event" (missing)="missing = true"></app-lookup>`,
  changeDetection: ChangeDetectionStrategy.Eager
})
class HostComponent {
  readonly control = new FormControl<string | null>(null);
  item: LookupItem | null = null;
  missing = false;
}

/** The app runs without zone.js, so nothing here calls detectChanges. */
describe('LookupComponent', () => {
  const doctors = Array.from({ length: 25 }, (_, i) => pickItem('doctors', { id: `d${i}`, name: `Doctor ${i}`, hint: i ? null : 'City Hospital' }));
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let find: jasmine.Spy;

  const get = <T extends HTMLElement>(selector: string) => fixture.nativeElement.querySelector(selector) as T;
  const lines = () => [...fixture.nativeElement.querySelectorAll('li')].map((line: HTMLElement) => line.textContent!.trim());
  const press = async (key: string) => {
    get('input').dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await fixture.whenStable();
  };
  const click = async (selector: string) => {
    get(selector).click();
    await fixture.whenStable();
  };

  // styles.css hides the page until main.ts shows it, and nothing hidden takes the focus
  beforeAll(() => { document.body.style.visibility = 'visible'; });
  afterAll(() => { document.body.style.visibility = ''; });

  beforeEach(async () => {
    find = jasmine.createSpy().and.callFake((_kind, { id, skip = 0, take }) => {
      const all = id ? doctors.filter(doctor => doctor.id === id) : doctors;
      return of({ data: all.slice(skip, skip + take), totalCount: all.length });
    });
    TestBed.configureTestingModule({ declarations: [HostComponent], imports: [SharedModule], providers: [{ provide: LookupService, useValue: { find } }] });
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    fixture.autoDetectChanges();
    await fixture.whenStable();
  });

  it('should ask for the list only when it is opened, and give the chosen one', async () => {
    expect(find).not.toHaveBeenCalled();
    expect(get('#doctor').textContent!.trim()).toBe('Self');
    await click('#doctor');
    expect(lines().slice(0, 2)).toEqual(['Self', 'Dr. Doctor 0City Hospital']);
    expect(lines().length).toBe(21);
    expect(document.activeElement).toBe(get('input'));

    await click('li:nth-child(3)');
    expect(host.control.value).toBe('d1');
    expect(host.item?.name).toBe('Doctor 1');
    expect(get('#doctor').textContent!.trim()).toBe('Dr. Doctor 1');
    expect(lines().length).toBe(0);
  });

  it('should work with the keyboard, and fetch the rest at the end', async () => {
    await click('#doctor');
    for (let i = 0; i < 20; i++) await press('ArrowDown');
    expect(find.calls.mostRecent().args[1].skip).toBe(20);
    expect(lines().length).toBe(26);
    await press('ArrowDown');
    await press('Enter');
    expect(host.control.value).toBe('d20');

    const closing = jasmine.createSpy();
    document.addEventListener('keydown', closing);
    await click('#doctor');
    await press('Escape');
    document.removeEventListener('keydown', closing);
    // The dialog around it stays open
    expect(closing).not.toHaveBeenCalled();
    expect(lines().length).toBe(0);
    expect(host.control.value).toBe('d20');
    expect(document.activeElement).toBe(get('#doctor'));
  });

  it('should find the name of a value it is given, and say when there is none', async () => {
    host.control.setValue('d7');
    await fixture.whenStable();
    expect(find).toHaveBeenCalledOnceWith('doctors', { id: 'd7', take: 1 });
    expect(get('#doctor').textContent!.trim()).toBe('Dr. Doctor 7');
    host.control.setValue('gone');
    await fixture.whenStable();
    expect(host.missing).toBeTrue();
  });

  it('should offer another try when the list does not come', async () => {
    find.and.returnValue(throwError(() => new Error('offline')));
    await click('#doctor');
    expect(get('.note').textContent).toContain('could not be loaded');
    find.and.returnValue(of({ data: [], totalCount: 0 }));
    await click('.again');
    expect(get('.note').textContent).toContain('Nothing to choose from yet.');
  });
});
