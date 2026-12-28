import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ApiResponse } from '../../core/models/lims.models';
import { ApiService } from '../../core/services/api.service';
import { CatalogStore } from '../../shared/catalog/catalog-page';

export const PATIENT_GENDERS = ['Male', 'Female', 'Other'];
export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

interface PatientData {
  id: string;
  /** "PAT-1001", given by the API. */
  code: string;
  firstName: string;
  lastName: string | null;
  /** "1990-05-17" */
  dateOfBirth: string;
  /** Only the age was known; the date was worked out from it. */
  isDobEstimated: boolean;
  gender: string;
  bloodGroup: string | null;
  mobileNo: string;
  email: string | null;
  emergencyContact: string | null;
  address: string | null;
  medicalHistory: string | null;
  allergies: string | null;
  isActive: boolean;
  registeredOn: string;
}

export interface Patient extends PatientData { name: string; }
export type PatientInput = Omit<PatientData, 'id' | 'code' | 'registeredOn'>;

export interface PatientQuery {
  text: string | null;
  isActive?: boolean | null;
  skip: number;
  take: number;
}

export interface PatientList {
  data: Patient[];
  /** How many match in all, not only those in data. */
  totalCount: number;
}

const named = (patient: PatientData): Patient =>
  ({ ...patient, name: [patient.firstName, patient.lastName].filter(Boolean).join(' ') });

/** A lab has thousands of patients, so the API searches and sends a part at a time. */
@Injectable({ providedIn: 'root' })
export class PatientService implements CatalogStore<Patient, PatientInput> {
  constructor(private readonly api: ApiService) {}

  search(query: PatientQuery): Observable<PatientList> {
    return this.api.post<ApiResponse<{ data: PatientData[]; totalCount: number }>>('patients/search', query).pipe(
      map(({ response }) => ({ data: (response?.data ?? []).map(named), totalCount: response?.totalCount ?? 0 })));
  }

  save(input: PatientInput, id?: string): Observable<Patient> {
    const request = id
      ? this.api.put<ApiResponse<PatientData>>(`patients/${id}`, input)
      : this.api.post<ApiResponse<PatientData>>('patients', input);
    return request.pipe(map(result => named(result.response!)));
  }

  delete(id: string): Observable<unknown> {
    return this.api.delete(`patients/${id}`);
  }
}
