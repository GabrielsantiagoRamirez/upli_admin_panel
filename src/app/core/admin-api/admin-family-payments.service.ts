import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import {
  FamilyPaymentApprovalRow,
  FamilyPaymentAuditRow,
  FamilyPaymentCardRow,
  FamilyPaymentDetail,
  FamilyPaymentExportFormat,
  FamilyPaymentListFilters,
  FamilyPaymentNotificationRow,
  FamilyPaymentRow,
  FamilyPaymentStats,
} from './admin-family-payments.models';

@Injectable({ providedIn: 'root' })
export class AdminFamilyPaymentsService {
  #http = inject(HttpClient);

  getCards(filters: FamilyPaymentListFilters = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/family-payments/cards'), {
      params: this.toParams(filters),
    });
  }

  getPayments(filters: FamilyPaymentListFilters = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/family-payments/payments'), {
      params: this.toParams(filters),
    });
  }

  getPayment(paymentId: string) {
    return this.#http.get<ApiResponse<FamilyPaymentDetail>>(buildApiUrl(`admin/family-payments/payments/${paymentId}`));
  }

  getApprovals(filters: FamilyPaymentListFilters = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/family-payments/approvals'), {
      params: this.toParams(filters),
    });
  }

  getAuditLogs(filters: FamilyPaymentListFilters = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/family-payments/audit-logs'), {
      params: this.toParams(filters),
    });
  }

  getNotificationEvents(filters: FamilyPaymentListFilters = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/family-payments/notification-events'), {
      params: this.toParams(filters),
    });
  }

  getStats(filters: FamilyPaymentListFilters = {}) {
    return this.#http.get<ApiResponse<FamilyPaymentStats>>(buildApiUrl('admin/family-payments/stats'), {
      params: this.toParams(filters),
    });
  }

  exportData(format: FamilyPaymentExportFormat, filters: FamilyPaymentListFilters = {}) {
    return this.#http.get(buildApiUrl('admin/family-payments/export'), {
      params: this.toParams({ ...filters, format }),
      responseType: 'blob',
      observe: 'response',
    });
  }

  pollNotificationEvents(since: string): Observable<ApiResponse<FamilyPaymentNotificationRow[]>> {
    return this.#http.get<ApiResponse<FamilyPaymentNotificationRow[]>>(
      buildApiUrl('admin/family-payments/notification-events'),
      { params: this.toParams({ since, pageSize: 50 }) }
    );
  }

  private toParams(filters: FamilyPaymentListFilters): HttpParams {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        params = params.set(key, String(value));
      }
    });
    return params;
  }
}
