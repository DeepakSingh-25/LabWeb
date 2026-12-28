import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { ApiResponse, DashboardSummary } from '../../core/models/lims.models';
import { ApiService } from '../../core/services/api.service';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  readonly apiEnabled = environment.dashboardApiEnabled;
  constructor(private readonly api: ApiService) {}

  getSummary(filters: { fromDate?: string; toDate?: string }): Observable<DashboardSummary> {
    if (!this.apiEnabled) return of(this.emptySummary());
    return this.api.get<ApiResponse<DashboardSummary>>('dashboard/summary', filters).pipe(
      map(result => result.response ?? this.emptySummary())
    );
  }

  emptySummary(): DashboardSummary {
    return {
      totalPatients: null,
      todayPatients: null,
      todayBookings: null,
      pendingSamples: null,
      testsInProgress: null,
      pendingReports: null,
      completedReports: null,
      todayRevenue: null,
      dailyPatients: { labels: [], values: [] },
      monthlyRevenue: { labels: [], values: [] },
      testCategoryDistribution: { labels: [], values: [] },
      bookingStatusDistribution: { labels: [], values: [] },
      recentBookings: [],
      pendingSampleCollections: [],
      pendingTestResults: [],
      recentReports: []
    };
  }
}
