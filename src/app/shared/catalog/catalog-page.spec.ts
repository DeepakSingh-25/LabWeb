import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { Subject } from 'rxjs';

import { PermissionService } from '../../core/services/permission.service';
import { ToastService } from '../../core/services/toast.service';
import { Part } from './api-data';
import { CatalogItem, CatalogPage } from './catalog-page';

@Component({
  selector: 'app-host',
  standalone: false,
  template: `<p>{{ loading ? 'loading' : loadFailed ? 'failed' : 'ready' }} {{ saving ? 'saving' : '' }}</p>
    <b *ngFor="let item of items">{{ item.name }}</b>`,
  changeDetection: ChangeDetectionStrategy.Eager
})
class HostComponent extends CatalogPage<CatalogItem, string> {
  readonly answers = { list: new Subject<Part<CatalogItem>>(), save: new Subject<CatalogItem>(), delete: new Subject<void>() };
  readonly form = new FormGroup({ name: new FormControl('Lipid') });
  protected readonly labels = {};
  protected readonly store = {
    search: () => (this.answers.list = new Subject()), save: () => this.answers.save, delete: () => this.answers.delete
  };
  protected toForm = () => ({});
  protected fromForm = () => 'Lipid';
}

/** The app runs without zone.js: a late answer is only drawn when the page asks for it. Nothing here calls detectChanges. */
describe('CatalogPage', () => {
  let fixture: ComponentFixture<HostComponent>;
  let page: HostComponent;
  const text = async () => {
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).textContent!.replace(/\s+/g, ' ').trim();
  };
  const list = (...names: string[]) => ({ data: names.map(name => ({ id: name, name })), totalCount: names.length });
  const answer = <T>(subject: Subject<T>, value: T) => {
    subject.next(value);
    subject.complete();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [HostComponent],
      providers: [
        { provide: ToastService, useValue: jasmine.createSpyObj('ToastService', ['success', 'error']) },
        { provide: PermissionService, useValue: { hasAnyRole: () => true } }
      ]
    });
    fixture = TestBed.createComponent(HostComponent);
    fixture.autoDetectChanges();
    page = fixture.componentInstance;
  });

  it('should draw the list, a saved item and a deletion as soon as the answer arrives', async () => {
    expect(await text()).toBe('loading');
    answer(page.answers.list, list('CBC'));
    expect(await text()).toBe('ready CBC');

    page.save();
    answer(page.answers.save, { id: '2', name: 'Lipid' });
    answer(page.answers.list, list('CBC', 'Lipid'));
    expect(await text()).toBe('ready CBCLipid');

    page.askDelete(page.items[0]);
    page.confirmDelete();
    answer(page.answers.delete, undefined);
    answer(page.answers.list, list('Lipid'));
    expect(await text()).toBe('ready Lipid');
  });

  it('should say so when loading fails', async () => {
    expect(await text()).toBe('loading');
    page.answers.list.error(new Error('offline'));
    expect(await text()).toBe('failed');
  });
});
