import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from '../../core/models/lims.models';
import { ApiService } from '../../core/services/api.service';
import { Part, unwrapPart } from './api-data';

/** The lists the API offers for dropdowns, under api/lookups. */
export type LookupKind = 'doctors' | 'tests' | 'packages' | 'test-categories' | 'test-parameters' | 'suppliers' | 'inventory-items'
  | 'stock-batches' | 'technicians';

/** One line of a dropdown. What its list doesn't have is null. */
export interface LookupItem {
  id: string;
  name: string;
  code: string | null;
  /** Told apart by this: a doctor's hospital, a parameter's test, someone's role. */
  hint: string | null;
  unit: string | null;
  price: number | null;
  /** What is left in store. */
  quantity: number | null;
  expiryDate: string | null;
  criticalLow: number | null;
  criticalHigh: number | null;
  testIds: string[] | null;
}

export interface LookupSearch {
  text?: string | null;
  /** Only this one, also when it is no longer offered. */
  id?: string;
  /** The test of the parameters, or the item of the batches. */
  parentId?: string | null;
  includeInactive?: boolean;
  skip?: number;
  take?: number;
}

@Injectable({ providedIn: 'root' })
export class LookupService {
  constructor(private readonly api: ApiService) {}

  find(kind: LookupKind, search: LookupSearch): Observable<Part<LookupItem>> {
    return this.api.post<ApiResponse<Part<LookupItem>>>(`lookups/${kind}`, search).pipe(unwrapPart());
  }
}
