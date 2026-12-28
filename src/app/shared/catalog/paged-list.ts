import { HttpErrorResponse } from '@angular/common/http';
import { Directive, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, finalize } from 'rxjs';
import { UserRole } from '../../core/models/lims.models';
import { PermissionService } from '../../core/services/permission.service';
import { isOffline } from './api-data';
import { ServerList } from './server-list';

/** A list whose rows have dialogs. The page names its open dialog in `dialog` and sends its changes through `run`. */
@Directive()
export abstract class PagedList<T extends { id: string | number }> extends ServerList<T> {
  /** Which dialog is open; empty for none. */
  dialog = '';
  /** The row the dialog is about. */
  current: T | null = null;
  busy = false;

  protected readonly permissions = inject(PermissionService);

  open(dialog: string, item: T | null = null): void {
    this.current = item;
    this.dialog = dialog;
  }

  close(): void {
    if (!this.busy) this.dialog = '';
  }

  /** Sends a change. Afterwards the dialog closes and the list is fetched again, as a change can move a row out of it. */
  run<V>(request: Observable<V>, message: string | ((answer: V) => string)): void {
    if (this.busy) return;
    this.busy = true;
    request.pipe(finalize(() => this.view.markForCheck())).subscribe({
      next: answer => {
        this.busy = false;
        this.done(typeof message === 'string' ? message : message(answer));
      },
      error: (error: HttpErrorResponse) => {
        this.busy = false;
        if (isOffline(error)) this.toast.error('Could not reach the server. Check your connection and try again.', 'Not saved');
        if (error.status === 404) this.done();
      }
    });
  }

  /** For a dialog that did its own saving. */
  done(message?: string): void {
    this.dialog = '';
    if (message) this.toast.success(message, 'Saved');
    this.load();
    this.view.markForCheck();
  }

  can(...roles: UserRole[]): boolean {
    return this.permissions.hasAnyRole(roles);
  }

  trackById(_index: number, item: T): T['id'] {
    return item.id;
  }

  /** Opens a dialog for a link that ends in ?action=new. Call it in the constructor. */
  protected openFromLink(route: ActivatedRoute, router: Router, dialog: string, allowed: () => boolean): void {
    route.queryParamMap.pipe(takeUntilDestroyed()).subscribe(query => {
      if (query.get('action') !== 'new') return;
      if (allowed() && !this.dialog) {
        this.open(dialog);
        this.view.markForCheck();
      }
      void router.navigate([], { relativeTo: route, queryParams: {}, replaceUrl: true });
    });
  }
}
