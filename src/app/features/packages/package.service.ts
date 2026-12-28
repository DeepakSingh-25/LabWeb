import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiResponse } from '../../core/models/lims.models';
import { ApiService } from '../../core/services/api.service';
import { Part, unwrapPart } from '../../shared/catalog/api-data';
import { CatalogSearch, CatalogStore } from '../../shared/catalog/catalog-page';

export interface PackageTest {
  id: string;
  code: string;
  name: string;
  /** What the test costs on its own today. */
  price: number;
  isActive: boolean;
}

export interface LabPackage {
  id: string;
  code: string;
  name: string;
  price: number;
  /** Days it can be used after it is bought; null means no limit. */
  validityDays: number | null;
  description: string | null;
  isActive: boolean;
  tests: PackageTest[];
}

export type PackageInput = Omit<LabPackage, 'id' | 'tests'> & { testIds: string[] };

@Injectable({ providedIn: 'root' })
export class PackageService implements CatalogStore<LabPackage, PackageInput> {
  constructor(private readonly api: ApiService) {}

  search(search: CatalogSearch): Observable<Part<LabPackage>> {
    return this.api.post<ApiResponse<Part<LabPackage>>>('packages/search', search).pipe(unwrapPart());
  }

  save(input: PackageInput, id?: string): Observable<LabPackage> {
    const request = id
      ? this.api.put<ApiResponse<LabPackage>>(`packages/${id}`, input)
      : this.api.post<ApiResponse<LabPackage>>('packages', input);
    return request.pipe(map(result => result.response!));
  }

  delete(id: string): Observable<unknown> {
    return this.api.delete(`packages/${id}`);
  }
}
