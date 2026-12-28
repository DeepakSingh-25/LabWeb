import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiResponse } from '../../core/models/lims.models';
import { ApiService } from '../../core/services/api.service';
import { Part, unwrapPart } from '../../shared/catalog/api-data';
import { CatalogSearch, CatalogStore } from '../../shared/catalog/catalog-page';

/** A doctor who sends patients to the lab. */
export interface Doctor {
  id: string;
  /** Without "Dr.", which the page puts in front. */
  name: string;
  specialization: string;
  hospital: string | null;
  mobileNo: string;
  email: string | null;
  address: string | null;
  isActive: boolean;
}

export type DoctorInput = Omit<Doctor, 'id'>;

@Injectable({ providedIn: 'root' })
export class DoctorService implements CatalogStore<Doctor, DoctorInput> {
  constructor(private readonly api: ApiService) {}

  search(search: CatalogSearch): Observable<Part<Doctor>> {
    return this.api.post<ApiResponse<Part<Doctor>>>('doctors/search', search).pipe(unwrapPart());
  }

  save(input: DoctorInput, id?: string): Observable<Doctor> {
    const request = id
      ? this.api.put<ApiResponse<Doctor>>(`doctors/${id}`, input)
      : this.api.post<ApiResponse<Doctor>>('doctors', input);
    return request.pipe(map(result => result.response!));
  }

  delete(id: string): Observable<unknown> {
    return this.api.delete(`doctors/${id}`);
  }
}
