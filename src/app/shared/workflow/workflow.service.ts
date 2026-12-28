import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from '../../core/models/lims.models';
import { ApiService } from '../../core/services/api.service';
import { Part, unwrap, unwrapPart } from '../catalog/api-data';
import {
  Booking, BookingInput, Invoice, LabOrder, LabOrderDetail, Payment, Report, ReportTemplate, Retest, Sample, WaitingSample
} from './workflow.models';

/** Which bookings to list; the numbers are the API's. */
export enum BookingView { All = 0, Outstanding = 1, Refundable = 2 }
export type OrderStage = 'worklist' | 'entry' | 'verification' | 'approval' | 'approved' | 'reports';

export interface Search { text: string | null; skip: number; take: number; from?: string | null; to?: string | null; }

export interface CollectInput {
  bookingId: string;
  orderIds: string[];
  /** An instant with its time zone, as toISOString gives it. */
  collectedOn: string;
  collectedBy: string;
  isHomeCollection: boolean;
  notes: string | null;
}

/** Everything from a booking to its report. Searches are POSTs, so names and mobile numbers stay out of addresses and logs. */
@Injectable({ providedIn: 'root' })
export class WorkflowService {
  constructor(private readonly api: ApiService) {}

  // Bookings and billing
  bookings(search: Search & { view?: BookingView; status?: string | null }): Observable<Part<Booking>> {
    return this.part('bookings/search', search);
  }
  /** What the lab adds to a new bill. */
  taxPercent(): Observable<number> { return this.get('bookings/tax-percent'); }
  saveBooking(input: BookingInput, id?: string): Observable<Booking> {
    return id ? this.put(`bookings/${id}`, input) : this.post('bookings', input);
  }
  cancelBooking(id: string, reason: string): Observable<Booking> { return this.post(`bookings/${id}/cancel`, { reason }); }
  invoice(bookingId: string): Observable<Invoice> { return this.get(`bookings/${bookingId}/invoice`); }
  payments(search: Search & { isRefund: boolean }): Observable<Part<Payment>> { return this.part('billing/payments/search', search); }
  addPayment(input: { bookingId: string; amount: number; method: string; paidOn: string; reference: string | null; refundReason: string | null }): Observable<Payment> {
    return this.post(input.refundReason === null ? 'billing/payments' : 'billing/refunds', input);
  }

  // Samples
  waitingSamples(search: Search): Observable<Part<WaitingSample>> { return this.part('samples/waiting', search); }
  samples(search: Search & { status: string | null }): Observable<Part<Sample>> { return this.part('samples/search', search); }
  collect(input: CollectInput): Observable<Sample[]> { return this.post('samples', input); }
  receive(id: string): Observable<Sample> { return this.post(`samples/${id}/receive`, {}); }
  reject(id: string, reason: string, remarks: string | null): Observable<Sample> { return this.post(`samples/${id}/reject`, { reason, remarks }); }

  // Laboratory
  orders(search: Search & { stage: OrderStage }): Observable<Part<LabOrder>> { return this.part('laboratory/search', search); }
  order(id: string): Observable<LabOrderDetail> { return this.get(`laboratory/${id}`); }
  assign(id: string, technicianId: string | null, priority: string): Observable<LabOrder> {
    return this.put(`laboratory/${id}/assign`, { technicianId, priority });
  }
  saveResults(id: string, results: { parameterId: string | null; value: string }[], remarks: string | null, submit: boolean): Observable<LabOrder> {
    return this.put(`laboratory/${id}/results`, { results, remarks, submit });
  }
  review(id: string, action: 'accept' | 'return' | 'retest', remarks: string | null, newSample = false): Observable<LabOrder> {
    return this.post(`laboratory/${id}/review`, { action, remarks, newSample });
  }
  retests(search: Search): Observable<Part<Retest>> { return this.part('laboratory/retests/search', search); }

  // Reports. Reception may not open the laboratory, so its lists come from an address of their own
  reports(search: Search & { stage: OrderStage }): Observable<Part<LabOrder>> { return this.part('reports/search', search); }
  report(bookingId: string, orderId?: string): Observable<Report> {
    return this.api.get<ApiResponse<Report>>(`reports/bookings/${bookingId}`, { orderId }).pipe(unwrap());
  }
  templates(search: Search): Observable<Part<ReportTemplate>> { return this.part('reports/templates/search', search); }
  saveTemplate(input: Omit<ReportTemplate, 'id' | 'categoryName'>, id?: string): Observable<ReportTemplate> {
    return id ? this.put(`reports/templates/${id}`, input) : this.post('reports/templates', input);
  }
  deleteTemplate(id: string): Observable<unknown> { return this.api.delete(`reports/templates/${id}`); }

  private get<T>(path: string): Observable<T> { return this.api.get<ApiResponse<T>>(path).pipe(unwrap()); }
  private post<T>(path: string, body: unknown): Observable<T> { return this.api.post<ApiResponse<T>>(path, body).pipe(unwrap()); }
  private put<T>(path: string, body: unknown): Observable<T> { return this.api.put<ApiResponse<T>>(path, body).pipe(unwrap()); }
  private part<T>(path: string, search: unknown): Observable<Part<T>> { return this.api.post<ApiResponse<Part<T>>>(path, search).pipe(unwrapPart()); }
}
