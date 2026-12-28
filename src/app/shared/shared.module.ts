import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { BreadcrumbComponent } from '../common/breadcrumb/breadcrumb.component';
import { ConfirmDialogComponent } from './components/confirm-dialog/confirm-dialog.component';
import { DialogComponent } from './components/dialog.component';
import { FieldComponent } from './components/field.component';
import { ListStateComponent } from './components/list-state.component';
import { LookupComponent } from './components/lookup.component';
import { LookupPickerComponent } from './components/lookup-picker.component';
import { ListPagerComponent, PagerComponent } from './components/pager.component';
import { StatusBadgeComponent } from './components/status-badge.component';
import { ViewSwitchComponent } from './components/view-switch.component';
import { KpiCardComponent } from './components/kpi-card/kpi-card.component';
import { ModuleWorkspaceComponent } from './components/module-workspace/module-workspace.component';
import { ToastContainerComponent } from './components/toast-container/toast-container.component';

@NgModule({
  declarations: [
    BreadcrumbComponent,
    ConfirmDialogComponent,
    DialogComponent,
    FieldComponent,
    ListStateComponent,
    LookupComponent,
    LookupPickerComponent,
    PagerComponent,
    ListPagerComponent,
    StatusBadgeComponent,
    ViewSwitchComponent,
    KpiCardComponent,
    ModuleWorkspaceComponent,
    ToastContainerComponent
  ],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterModule
  ],
  exports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterModule,
    BreadcrumbComponent,
    ConfirmDialogComponent,
    DialogComponent,
    FieldComponent,
    ListStateComponent,
    LookupComponent,
    LookupPickerComponent,
    PagerComponent,
    ListPagerComponent,
    StatusBadgeComponent,
    ViewSwitchComponent,
    KpiCardComponent,
    ModuleWorkspaceComponent,
    ToastContainerComponent
  ]
})
export class SharedModule {}
