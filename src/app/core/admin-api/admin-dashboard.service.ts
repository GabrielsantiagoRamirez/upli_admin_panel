import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ApiResponse } from './api-response.models';
import {
  DashboardActivityItem,
  DashboardEventItem,
  DashboardSummary,
  SuperAdminDashboardSummary,
  DashboardVakupliItem,
  StaffDashboardSummary,
  AdminEnterpriseDashboard,
} from './admin-dashboard.models';
import { buildApiUrl } from './api-url.util';

@Injectable({
  providedIn: 'root',
})
export class AdminDashboardService {
  #http = inject(HttpClient);

  getSummary(businessId?: number | string) {
    const params = this.withBusinessId(new HttpParams(), businessId);
    return this.#http.get<ApiResponse<DashboardSummary>>(
      buildApiUrl('dashboard/summary'),
      { params }
    );
  }

  getSuperAdminSummary() {
    return this.#http.get<ApiResponse<SuperAdminDashboardSummary>>(
      buildApiUrl('admin/dashboard/summary')
    );
  }

  getEnterpriseDashboard(page = 1, pageSize = 25) {
    const params = new HttpParams()
      .set('page', String(Math.max(1, Math.trunc(page))))
      .set('pageSize', String(Math.min(200, Math.max(1, Math.trunc(pageSize)))));
    return this.#http.get<ApiResponse<AdminEnterpriseDashboard>>(
      buildApiUrl('v1/admin/dashboard'),
      { params }
    );
  }

  getActivity(businessId?: number | string, take = 10) {
    let params = this.withBusinessId(new HttpParams(), businessId);
    params = params.set('take', String(take));
    return this.#http.get<ApiResponse<DashboardActivityItem[]>>(
      buildApiUrl('dashboard/activity'),
      { params }
    );
  }

  getEvents(businessId?: number | string) {
    const params = this.withBusinessId(new HttpParams(), businessId);
    return this.#http.get<ApiResponse<DashboardEventItem[]>>(
      buildApiUrl('dashboard/events'),
      { params }
    );
  }

  getVakupli(businessId?: number | string) {
    const params = this.withBusinessId(new HttpParams(), businessId);
    return this.#http.get<ApiResponse<DashboardVakupliItem[]>>(
      buildApiUrl('dashboard/vakupli'),
      { params }
    );
  }

  getStaffSummary(businessId: number | string) {
    return this.#http.get<ApiResponse<StaffDashboardSummary>>(
      buildApiUrl('dashboard/staff-summary'),
      { params: new HttpParams().set('businessId', String(businessId)) }
    );
  }

  private withBusinessId(params: HttpParams, businessId?: number | string) {
    if (businessId === undefined || businessId === null || businessId === '') {
      return params;
    }
    return params.set('businessId', String(businessId));
  }
}
