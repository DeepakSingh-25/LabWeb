import { ChangeDetectionStrategy, Component, HostListener, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ToastService } from '../../../core/services/toast.service';

export interface WorkspaceFormField {
  key: string;
  label: string;
  type: 'text' | 'email' | 'tel' | 'number' | 'date' | 'select' | 'textarea';
  placeholder?: string;
  required?: boolean;
  options?: string[];
  colClass?: string;
}

export interface WorkspaceRouteData {
  title: string;
  section: string;
  subtitle: string;
  primaryAction: string;
  columns: string[];
  apiEndpoint: string;
  icon: string;
  formMode?: 'offcanvas' | 'modal';
  formTitle?: string;
  formSubtitle?: string;
  formFields?: WorkspaceFormField[];
}

@Component({
  selector: 'app-module-workspace',
  standalone: false,
  templateUrl: './module-workspace.component.html',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class ModuleWorkspaceComponent implements OnInit {
  config: WorkspaceRouteData = {
    title: 'Module',
    section: 'LabFlow',
    subtitle: '',
    primaryAction: 'Add New',
    columns: [],
    apiEndpoint: '',
    icon: 'fa-solid fa-layer-group',
    formMode: 'offcanvas'
  };

  searchTerm = '';
  statusFilter = '';
  drawerOpen = false;
  form!: FormGroup;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly router: Router,
    private readonly fb: FormBuilder,
    private readonly toast: ToastService
  ) {}

  ngOnInit(): void {
    this.route.data.subscribe(data => {
      if (data['workspace']) {
        this.config = data['workspace'] as WorkspaceRouteData;
        this.buildForm();
      }
    });

    this.route.queryParamMap.subscribe(params => {
      if (params.get('action') === 'new') {
        this.openForm();
      }
    });
  }

  get activeFormMode(): 'offcanvas' | 'modal' {
    return this.config.formMode ?? 'offcanvas';
  }

  get activeFields(): WorkspaceFormField[] {
    if (this.config.formFields?.length) return this.config.formFields;
    return [
      { key: 'name', label: 'Name', type: 'text', placeholder: 'Enter name', required: true, colClass: 'col-md-6' },
      { key: 'code', label: 'Code / Reference', type: 'text', placeholder: 'Auto or custom code', colClass: 'col-md-6' },
      { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Pending', 'Inactive'], colClass: 'col-md-6' },
      { key: 'notes', label: 'Notes / Description', type: 'textarea', placeholder: 'Optional notes...', colClass: 'col-12' }
    ];
  }

  openForm(): void {
    this.buildForm();
    this.drawerOpen = true;
  }

  closeForm(): void {
    this.drawerOpen = false;
    if (this.route.snapshot.queryParamMap.get('action') === 'new') {
      this.router.navigate([], { relativeTo: this.route, queryParams: { action: null }, queryParamsHandling: 'merge', replaceUrl: true });
    }
  }

  submitForm(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.toast.warning('Please fill in all required fields before saving.', 'Validation');
      return;
    }
    this.toast.info(`Form validated. Connect ${this.config.apiEndpoint} to save this record.`, this.config.formTitle || this.config.primaryAction);
    this.closeForm();
  }

  resetFilters(): void {
    this.searchTerm = '';
    this.statusFilter = '';
  }

  hasError(key: string): boolean {
    const ctrl = this.form?.get(key);
    return !!(ctrl && ctrl.invalid && (ctrl.touched || ctrl.dirty));
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.drawerOpen) {
      this.closeForm();
    }
  }

  private buildForm(): void {
    const group: Record<string, unknown> = {};
    this.activeFields.forEach(field => {
      const validators = [];
      if (field.required) validators.push(Validators.required);
      if (field.type === 'email') validators.push(Validators.email);
      group[field.key] = ['', validators];
    });
    this.form = this.fb.group(group);
  }
}
