import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Directive, EventEmitter, Input, OnInit, Output, inject } from '@angular/core';
import { Observable, finalize } from 'rxjs';
import { ToastService } from '../../core/services/toast.service';
import { isOffline } from '../catalog/api-data';
import { LabOrder, LabOrderDetail } from './workflow.models';
import { WorkflowService } from './workflow.service';

/** What the dialogs about one test share: they load its results, then send one answer. */
@Directive()
export abstract class OrderDialog implements OnInit {
  @Input({ required: true }) order!: LabOrder;
  @Output() readonly closed = new EventEmitter<void>();
  /** The message to show. */
  @Output() readonly saved = new EventEmitter<string>();

  detail: LabOrderDetail | null = null;
  failed = false;
  busy = false;

  protected readonly workflow = inject(WorkflowService);
  protected readonly view = inject(ChangeDetectorRef);
  private readonly toast = inject(ToastService);

  protected loaded(_detail: LabOrderDetail): void { }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.failed = false;
    this.workflow.order(this.order.id).pipe(finalize(() => this.view.markForCheck())).subscribe({
      next: detail => {
        this.detail = detail;
        this.loaded(detail);
      },
      error: () => { this.failed = true; }
    });
  }

  protected send(request: Observable<LabOrder>, message: (order: LabOrder) => string): void {
    if (this.busy) return;
    this.busy = true;
    request.pipe(finalize(() => { this.busy = false; this.view.markForCheck(); })).subscribe({
      next: order => this.saved.emit(message(order)),
      error: (error: HttpErrorResponse) => {
        if (isOffline(error)) this.toast.error('Could not reach the server. Check your connection and try again.', 'Not saved');
      }
    });
  }
}
