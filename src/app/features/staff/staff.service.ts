import { Injectable } from '@angular/core';
import { Observable, map, throwError } from 'rxjs';
import { ApiResponse } from '../../core/models/lims.models';
import { ApiService } from '../../core/services/api.service';
import { Part, unwrap, unwrapPart } from '../../shared/catalog/api-data';
import { CatalogSearch, CatalogStore } from '../../shared/catalog/catalog-page';

interface StaffData {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  mobileNo: string | null;
  role: string;
  department: string | null;
  isActive: boolean;
  /** Their email can't be changed any more. */
  hasSignedIn: boolean;
  isYou: boolean;
  lastLoginOn: string | null;
}

export interface Staff extends StaffData { name: string; }
export type StaffInput = Pick<StaffData, 'firstName' | 'lastName' | 'email' | 'mobileNo' | 'role' | 'department' | 'isActive'>;

const named = (person: StaffData): Staff => ({ ...person, name: person.fullName });

@Injectable({ providedIn: 'root' })
export class StaffService implements CatalogStore<Staff, StaffInput> {
  constructor(private readonly api: ApiService) {}

  search(search: CatalogSearch): Observable<Part<Staff>> {
    return this.api.post<ApiResponse<Part<StaffData>>>('staff/search', search).pipe(unwrapPart(), map(({ data, totalCount }) => ({ data: data.map(named), totalCount })));
  }

  /** How many active people have each role. */
  roleCounts(): Observable<Record<string, number>> {
    return this.api.get<ApiResponse<Record<string, number>>>('staff/role-counts').pipe(unwrap());
  }

  save(input: StaffInput, id?: string): Observable<Staff> {
    const request = id
      ? this.api.put<ApiResponse<StaffData>>(`staff/${id}`, input)
      : this.api.post<ApiResponse<StaffData>>('staff', input);
    return request.pipe(map(({ response }) => named(response!)));
  }

  /** Their name stays on what they did, so people are set to Inactive instead. */
  delete(): Observable<unknown> {
    return throwError(() => new Error('Staff cannot be deleted.'));
  }
}
