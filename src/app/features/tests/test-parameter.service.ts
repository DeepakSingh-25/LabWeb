import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiResponse } from '../../core/models/lims.models';
import { ApiService } from '../../core/services/api.service';
import { Part, unwrapPart } from '../../shared/catalog/api-data';
import { CatalogSearch, CatalogStore } from '../../shared/catalog/catalog-page';

export interface TestParameter {
  id: string;
  testId: string;
  testCode: string;
  testName: string;
  testIsActive: boolean;
  categoryName: string;
  name: string;
  /** Null when the result has none, as with INR or a blood group. */
  unit: string | null;
  criticalLow: number | null;
  criticalHigh: number | null;
  isActive: boolean;
  rangeCount: number;
}

export type TestParameterInput = Omit<TestParameter, 'id' | 'testCode' | 'testName' | 'testIsActive' | 'categoryName' | 'rangeCount'>;

@Injectable({ providedIn: 'root' })
export class TestParameterService implements CatalogStore<TestParameter, TestParameterInput> {
  constructor(private readonly api: ApiService) {}

  search(search: CatalogSearch): Observable<Part<TestParameter>> {
    return this.api.post<ApiResponse<Part<TestParameter>>>('tests/parameters/search', search).pipe(unwrapPart());
  }

  save(input: TestParameterInput, id?: string): Observable<TestParameter> {
    const request = id
      ? this.api.put<ApiResponse<TestParameter>>(`tests/parameters/${id}`, input)
      : this.api.post<ApiResponse<TestParameter>>('tests/parameters', input);
    return request.pipe(map(result => result.response!));
  }

  delete(id: string): Observable<unknown> {
    return this.api.delete(`tests/parameters/${id}`);
  }
}
