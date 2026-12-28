import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from '../../core/models/lims.models';
import { ApiService } from '../../core/services/api.service';
import { Part, unwrap, unwrapPart } from '../../shared/catalog/api-data';

export interface LabSettings {
  /** As registered; the registration number and state come with it. */
  legalName: string;
  labin: string;
  labName: string;
  /** A data URL. */
  logo: string | null;
  accreditation: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  taxPercent: number;
  invoiceNote: string | null;
  requireApproval: boolean;
  showRanges: boolean;
  highlightAbnormal: boolean;
  reportNote: string | null;
  emailBooking: boolean;
  emailReport: boolean;
  emailCritical: boolean;
}

export type SettingsPart = 'profile' | 'general' | 'reports' | 'notifications';

export interface AuditLog {
  id: number;
  at: string;
  userName: string;
  role: string;
  module: string;
  action: string;
  record: string;
  details: string | null;
}

@Injectable({ providedIn: 'root' })
export class SettingsService {
  constructor(private readonly api: ApiService) {}

  get(): Observable<LabSettings> {
    return this.api.get<ApiResponse<LabSettings>>('settings').pipe(unwrap());
  }

  save(part: SettingsPart, input: Partial<LabSettings>): Observable<LabSettings> {
    return this.api.put<ApiResponse<LabSettings>>(`settings/${part}`, input).pipe(unwrap());
  }

  auditLogs(search: { text: string | null; module: string | null; from: string | null; to: string | null; skip: number; take: number }): Observable<Part<AuditLog>> {
    return this.api.post<ApiResponse<Part<AuditLog>>>('settings/audit-logs/search', search).pipe(unwrapPart());
  }
}
