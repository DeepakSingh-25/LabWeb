import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { colorFor } from '../../shared/catalog/catalog-colors';
import { CatalogPage, CatalogStore, required } from '../../shared/catalog/catalog-page';
import { ReportTemplate } from '../../shared/workflow/workflow.models';
import { WorkflowService } from '../../shared/workflow/workflow.service';

type TemplateInput = Omit<ReportTemplate, 'id' | 'categoryName'>;

@Component({
  selector: 'app-report-templates',
  standalone: false,
  templateUrl: './report-templates.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class ReportTemplatesComponent extends CatalogPage<ReportTemplate, TemplateInput> {
  readonly colorFor = colorFor;

  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [required, Validators.maxLength(100)] }),
    categoryId: new FormControl<string | null>(null),
    pageSize: new FormControl('A4', { nonNullable: true }),
    headerText: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(300)] }),
    footerText: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] }),
    showLogo: new FormControl(true, { nonNullable: true }),
    showSignature: new FormControl(true, { nonNullable: true }),
    signatureText: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(200)] }),
    isActive: new FormControl(true, { nonNullable: true })
  });
  protected readonly labels = { name: 'Template name', headerText: 'Header', footerText: 'Footer', signatureText: 'Signature' };
  protected readonly store: CatalogStore<ReportTemplate, TemplateInput>;

  constructor(workflow: WorkflowService) {
    super();
    this.store = {
      search: search => workflow.templates(search),
      save: (input, id) => workflow.saveTemplate(input, id),
      delete: id => workflow.deleteTemplate(id)
    };
  }

  protected override filters(): Record<string, unknown> {
    return {};
  }

  trackById(_index: number, template: ReportTemplate): string {
    return template.id;
  }

  protected toForm(template: ReportTemplate | null): Record<string, unknown> {
    return {
      name: template?.name ?? '', categoryId: template?.categoryId ?? null, pageSize: template?.pageSize ?? 'A4',
      headerText: template?.headerText ?? '', footerText: template?.footerText ?? '', showLogo: template?.showLogo ?? true,
      showSignature: template?.showSignature ?? true, signatureText: template?.signatureText ?? '', isActive: template?.isActive ?? true
    };
  }

  protected fromForm(): TemplateInput {
    const value = this.form.getRawValue();
    return {
      ...value, name: value.name.trim(), headerText: value.headerText.trim() || null, footerText: value.footerText.trim() || null,
      signatureText: value.signatureText.trim() || null
    };
  }
}
