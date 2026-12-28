import { ChangeDetectionStrategy, Component, Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'lims-list-view';

/** Whether the lists are shown as cards or as a table. One choice for all pages, kept in this browser. */
@Injectable({ providedIn: 'root' })
export class ListViewService {
  private readonly rows = signal(this.saved());

  isList(): boolean { return this.rows(); }

  show(asList: boolean): void {
    this.rows.set(asList);
    // A browser that keeps nothing still switches
    try { localStorage.setItem(STORAGE_KEY, asList ? 'list' : 'cards'); } catch { }
  }

  private saved(): boolean {
    try { return localStorage.getItem(STORAGE_KEY) === 'list'; } catch { return false; }
  }
}

/** The "Cards / List" buttons in the toolbar of a page. */
@Component({
  selector: 'app-view-switch',
  standalone: false,
  template: `
    <div class="switch" role="group" aria-label="View">
      <button type="button" title="Cards" aria-label="Show as cards" [attr.aria-pressed]="!view.isList()" (click)="view.show(false)"><i class="fa-solid fa-table-cells-large" aria-hidden="true"></i></button>
      <button type="button" title="List" aria-label="Show as a list" [attr.aria-pressed]="view.isList()" (click)="view.show(true)"><i class="fa-solid fa-list" aria-hidden="true"></i></button>
    </div>
  `,
  styles: [`
    :host { flex: none; }
    .switch { display: inline-flex; gap: 2px; padding: 3px; border: 1px solid var(--lims-border); border-radius: 10px; background: var(--lims-surface); }
    .switch button { display: inline-grid; place-items: center; width: 34px; height: 32px; padding: 0; border: 0; border-radius: 7px; background: none; color: var(--lims-text-muted); font-size: .92rem; }
    .switch button:hover { background: var(--lims-surface-alt); color: var(--lims-text); }
    .switch button[aria-pressed='true'] { background: var(--lims-primary); color: #fff; }
    .switch button:focus-visible { outline: 2px solid var(--lims-primary); outline-offset: 2px; }
    @media (max-width: 767px) { .switch button { width: 44px; height: 40px; } }
  `],
  changeDetection: ChangeDetectionStrategy.Eager
})
export class ViewSwitchComponent {
  constructor(readonly view: ListViewService) {}
}
