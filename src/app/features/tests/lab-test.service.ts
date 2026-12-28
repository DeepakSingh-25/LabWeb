import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiResponse } from '../../core/models/lims.models';
import { ApiService } from '../../core/services/api.service';
import { Part, unwrapPart } from '../../shared/catalog/api-data';
import { CatalogSearch, CatalogStore } from '../../shared/catalog/catalog-page';

/** Same list as SampleTypes in the API (Lab.Domain/Constants/Constants.cs). */
export const SAMPLE_TYPES = [
  'Whole Blood', 'Serum', 'Plasma', 'Urine', 'Stool', 'Sputum', 'Swab', 'Body Fluid', 'Tissue', 'Other', 'No Sample'
];

export interface LabTest {
  id: string;
  code: string;
  name: string;
  categoryId: string;
  categoryName: string;
  sampleType: string;
  container: string | null;
  price: number;
  turnaroundHours: number | null;
  preparation: string | null;
  isActive: boolean;
  parameterCount: number;
}

export type LabTestInput = Omit<LabTest, 'id' | 'categoryName' | 'parameterCount'>;

@Injectable({ providedIn: 'root' })
export class LabTestService implements CatalogStore<LabTest, LabTestInput> {
  constructor(private readonly api: ApiService) {}

  search(search: CatalogSearch): Observable<Part<LabTest>> {
    return this.api.post<ApiResponse<Part<LabTest>>>('tests/search', search).pipe(unwrapPart());
  }

  save(input: LabTestInput, id?: string): Observable<LabTest> {
    const request = id
      ? this.api.put<ApiResponse<LabTest>>(`tests/${id}`, input)
      : this.api.post<ApiResponse<LabTest>>('tests', input);
    return request.pipe(map(result => result.response!));
  }

  delete(id: string): Observable<unknown> {
    return this.api.delete(`tests/${id}`);
  }
}
