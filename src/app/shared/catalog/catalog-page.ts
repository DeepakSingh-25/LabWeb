import { HttpErrorResponse } from '@angular/common/http';
import { Directive, ElementRef, HostListener, ViewChild, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormGroup, ValidationErrors } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MonoTypeOperatorFunction, Observable, finalize } from 'rxjs';
import { UserRole } from '../../core/models/lims.models';
import { PermissionService } from '../../core/services/permission.service';
import { Part } from './api-data';
import { ServerList } from './server-list';

export interface CatalogItem {
  id: string;
  name: string;
  /** Left out by lists that have no status. */
  isActive?: boolean;
}

/** What the API is asked for; a page may add filters of its own. */
export interface CatalogSearch { text: string | null; skip: number; take: number; [filter: string]: unknown; }

/** TRow is what a row of the list holds, where that is more than the item itself. */
export interface CatalogStore<T, TInput, TRow = T> {
  search(search: CatalogSearch): Observable<Part<TRow>>;
  /** Without an id, adds a new one. */
  save(input: TInput, id?: string): Observable<T>;
  delete(id: string): Observable<unknown>;
}

export const required = (control: AbstractControl): ValidationErrors | null =>
  String(control.value ?? '').trim() ? null : { required: true };

/** Letters, numbers and hyphens, as the API wants for every code. */
export const CODE_PATTERN = /^\s*[A-Za-z0-9-]+\s*$/;

/** Puts the focus on a field; of a lookup, on the button inside. */
export const focusOn = (field: ElementRef<HTMLElement> | undefined): void =>
  (field?.nativeElement.querySelector('button') ?? field?.nativeElement)?.focus();

/**
 * What the list pages share: load, search, add, edit and delete, with cards styled by catalog.css.
 * The page itself supplies its service, form and wording.
 */
@Directive()
export abstract class CatalogPage<T extends CatalogItem, TInput, TRow = T> extends ServerList<TRow> {
  statusFilter: '' | 'active' | 'inactive' = '';

  formOpen = false;
  editing: T | null = null;
  saving = false;

  deleting: T | null = null;
  deleteBusy = false;

  abstract readonly form: FormGroup;
  protected abstract readonly store: CatalogStore<T, TInput, TRow>;
  /** Field names as the user reads them, for the messages under the fields. */
  protected abstract readonly labels: Record<string, string>;

  protected readonly permissions = inject(PermissionService);
  private openedFrom: HTMLElement | null = null;

  /** The first field gets the focus as soon as the form is drawn. */
  @ViewChild('firstField', { read: ElementRef }) set firstField(field: ElementRef<HTMLElement> | undefined) {
    focusOn(field);
  }

  protected abstract toForm(item: T | null): Record<string, unknown>;
  protected abstract fromForm(): TInput;

  /** Others can look at the list; the API refuses their changes as well. */
  get canManage(): boolean {
    return this.permissions.hasAnyRole([UserRole.LabAdmin]);
  }

  /** For a page where some may add and edit, but not delete. */
  get canDelete(): boolean {
    return this.canManage;
  }

  /** What the API should filter by. Null or undefined means not at all. */
  protected filters(): Record<string, unknown> {
    return { isActive: this.statusFilter ? this.statusFilter === 'active' : null };
  }

  protected override get filtered(): boolean {
    return Object.values(this.filters()).some(value => value !== null && value !== undefined);
  }

  protected override resetFilters(): void {
    this.statusFilter = '';
  }

  protected fetchPart(text: string | null, skip: number, take: number): Observable<Part<TRow>> {
    return this.store.search({ text, ...this.filters(), skip, take });
  }

  /** Where a new item turns up. Most lists are in order of name, so it can be on any page. */
  protected readonly newestFirst: boolean = false;

  /** Opens the form for a link that ends in ?action=new. Call it in the constructor. */
  protected openFormFromLink(route: ActivatedRoute, router: Router): void {
    route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(query => {
      if (query.get('action') !== 'new') return;
      if (this.canManage && !this.formOpen) {
        this.openForm();
        // The page may be on screen already, where a changed address alone draws nothing
        this.view.markForCheck();
      }
      void router.navigate([], { relativeTo: route, queryParams: {}, replaceUrl: true });
    });
  }

  openForm(item: T | null = null): void {
    this.openedFrom = document.activeElement as HTMLElement | null;
    this.editing = item;
    this.form.reset(this.toForm(item));
    this.formOpen = true;
  }

  closeForm(): void {
    if (this.saving) return;
    this.formOpen = false;
    // The page behind is inert until the next redraw, and can't take the focus before that
    setTimeout(() => this.openedFrom?.focus());
  }

  /** A stray click beside the form must not throw away what was typed. */
  onBackdrop(): void {
    if (!this.form.dirty) this.closeForm();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.formOpen) this.closeForm();
  }

  /** With addAnother, the form stays open and empties for the next one. */
  save(addAnother = false): void {
    if (this.saving) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const editing = this.editing;
    this.saving = true;
    this.store.save(this.fromForm(), editing?.id).pipe(this.redraw()).subscribe({
      next: saved => {
        this.saving = false;
        this.load(this.newestFirst && !editing ? 1 : this.page);
        if (addAnother) this.startNext();
        else this.closeForm();
        this.toast.success(`${saved.name} was ${editing ? 'updated' : 'added'}.`, 'Saved');
      },
      error: (error: HttpErrorResponse) => {
        this.saving = false;
        this.onFailure(error);
      }
    });
  }

  protected startNext(): void {
    this.editing = null;
    this.form.reset(this.toForm(null));
  }

  askDelete(item: T): void {
    this.deleting = item;
  }

  confirmDelete(): void {
    const item = this.deleting;
    if (!item || this.deleteBusy) return;
    this.deleteBusy = true;
    this.store.delete(item.id).pipe(this.redraw()).subscribe({
      next: () => {
        this.deleteBusy = false;
        this.deleting = null;
        this.load();
        this.toast.success(`${item.name} was deleted.`, 'Deleted');
      },
      error: (error: HttpErrorResponse) => {
        this.deleteBusy = false;
        this.deleting = null;
        this.onFailure(error);
      }
    });
  }

  /** The message for a field, once the user has been in it. */
  errorFor(key: string): string {
    const control = this.form.get(key);
    if (!control?.touched || !control.errors) return '';
    const label = this.labels[key];
    if (control.errors['required']) return `Enter the ${label.toLowerCase()}.`;
    if (control.errors['taken']) return `${label} is already in use.`;
    if (control.errors['maxlength']) return `Use ${control.errors['maxlength'].requiredLength} characters or fewer.`;
    return this.formatError(key);
  }

  /** What to say when the text itself isn't acceptable. */
  protected formatError(_key: string): string {
    return 'Use only letters, numbers and hyphens.';
  }

  /** The app runs without zone.js, so nothing draws an answer from the API unless it is asked to. */
  private redraw<V>(): MonoTypeOperatorFunction<V> {
    return finalize(() => this.view.markForCheck());
  }

  private onFailure(error: HttpErrorResponse): void {
    // errorInterceptor shows what the API said, but stays quiet when there was no answer
    if (error.status === 0) this.toast.error('Could not reach the server. Check your connection and try again.', 'Not saved');
    // The API knows all the items, this page only its own; the field that is taken says so as well
    const field = error.status === 409 && ['code', 'name', 'email'].find(key => new RegExp(`\\b${key}\\b`, 'i').test(error.error?.error ?? '') && this.form.get(key));
    if (field && this.formOpen) {
      this.form.get(field)!.setErrors({ taken: true });
      this.form.get(field)!.markAsTouched();
    }
    if (error.status === 404) {
      // Someone else deleted it in the meantime
      this.closeForm();
      this.load();
    }
  }
}
