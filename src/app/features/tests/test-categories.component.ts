import { ChangeDetectionStrategy, Component } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { CODE_PATTERN, CatalogPage, required } from '../../shared/catalog/catalog-page';
import { categoryLook } from './category-look';
import { TestCategory, TestCategoryInput, TestCategoryService } from './test-category.service';

@Component({
  selector: 'app-test-categories',
  standalone: false,
  templateUrl: './test-categories.component.html',
  styleUrl: '../../shared/catalog/catalog.css',
  changeDetection: ChangeDetectionStrategy.Eager
})
export class TestCategoriesComponent extends CatalogPage<TestCategory, TestCategoryInput> {
  readonly look = categoryLook;
  readonly form = new FormGroup({
    code: new FormControl('', { nonNullable: true, validators: [
      required, Validators.maxLength(20), Validators.pattern(CODE_PATTERN)
    ] }),
    name: new FormControl('', { nonNullable: true, validators: [required, Validators.maxLength(100)] }),
    isActive: new FormControl(true, { nonNullable: true }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(500)] })
  });
  protected readonly labels = { code: 'Category code', name: 'Category name', description: 'Description' };

  constructor(protected readonly store: TestCategoryService) {
    super();
  }

  /** The API refuses this too; saying so first saves a pointless confirmation. */
  override askDelete(category: TestCategory): void {
    if (!category.testCount) return super.askDelete(category);
    this.toast.warning(
      `${category.name} still has ${category.testCount} ${category.testCount === 1 ? 'test' : 'tests'}. Move or delete them first.`,
      'Category in use');
  }

  protected toForm(category: TestCategory | null): Record<string, unknown> {
    return {
      code: category?.code ?? '',
      name: category?.name ?? '',
      isActive: category?.isActive ?? true,
      description: category?.description ?? ''
    };
  }

  protected fromForm(): TestCategoryInput {
    const value = this.form.getRawValue();
    return {
      code: value.code.trim().toUpperCase(),
      name: value.name.trim(),
      isActive: value.isActive,
      description: value.description.trim() || null
    };
  }
}
