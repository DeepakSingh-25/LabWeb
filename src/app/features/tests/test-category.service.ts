import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiResponse } from '../../core/models/lims.models';
import { ApiService } from '../../core/services/api.service';
import { Part, unwrapPart } from '../../shared/catalog/api-data';
import { CatalogSearch, CatalogStore } from '../../shared/catalog/catalog-page';

export interface TestCategory {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  testCount: number;
}

export type TestCategoryInput = Omit<TestCategory, 'id' | 'testCount'>;

@Injectable({ providedIn: 'root' })
export class TestCategoryService implements CatalogStore<TestCategory, TestCategoryInput> {
  private readonly path = 'tests/categories';

  constructor(private readonly api: ApiService) {}

  search(search: CatalogSearch): Observable<Part<TestCategory>> {
    return this.api.post<ApiResponse<Part<TestCategory>>>(`${this.path}/search`, search).pipe(unwrapPart());
  }

  save(input: TestCategoryInput, id?: string): Observable<TestCategory> {
    const request = id
      ? this.api.put<ApiResponse<TestCategory>>(`${this.path}/${id}`, input)
      : this.api.post<ApiResponse<TestCategory>>(this.path, input);
    return request.pipe(map(result => result.response!));
  }

  delete(id: string): Observable<unknown> {
    return this.api.delete(`${this.path}/${id}`);
  }
}
