import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import {
  BusinessContentStatusResponse,
  BusinessFavoriteStats,
  BusinessQrScansPage,
  BusinessReportBookings,
  BusinessReportDelivery,
  BusinessReportOverview,
  BusinessReportRevenue,
  BusinessReview,
  BusinessReviewsPage,
} from './business-owner-insights.models';

@Injectable({ providedIn: 'root' })
export class BusinessOwnerInsightsService {
  #http = inject(HttpClient);

  getReviews(
    businessId: number | string,
    filters: { page?: number; pageSize?: number; status?: string } = {}
  ) {
    let params = new HttpParams();
    if (filters.page) params = params.set('page', String(filters.page));
    if (filters.pageSize) params = params.set('pageSize', String(filters.pageSize));
    if (filters.status) params = params.set('status', filters.status);
    return this.#http.get<ApiResponse<BusinessReviewsPage>>(
      buildApiUrl(`businesses/${businessId}/reviews`),
      { params }
    );
  }

  respondToReview(businessId: number | string, reviewId: number | string, response: string) {
    return this.#http.post<ApiResponse<BusinessReview>>(
      buildApiUrl(`businesses/${businessId}/reviews/${reviewId}/respond`),
      { response }
    );
  }

  getFavoriteStats(businessId: number | string) {
    return this.#http.get<ApiResponse<BusinessFavoriteStats>>(
      buildApiUrl(`businesses/${businessId}/favorite-stats`)
    );
  }

  getContentStatus(businessId: number | string) {
    return this.#http.get<ApiResponse<BusinessContentStatusResponse>>(
      buildApiUrl(`businesses/${businessId}/content-status`)
    );
  }

  getQrScans(
    businessId: number | string,
    filters: { page?: number; pageSize?: number; from?: string; to?: string } = {}
  ) {
    let params = new HttpParams();
    if (filters.page) params = params.set('page', String(filters.page));
    if (filters.pageSize) params = params.set('pageSize', String(filters.pageSize));
    if (filters.from) params = params.set('from', filters.from);
    if (filters.to) params = params.set('to', filters.to);
    return this.#http.get<ApiResponse<BusinessQrScansPage>>(
      buildApiUrl(`businesses/${businessId}/qr-scans`),
      { params }
    );
  }

  getReportOverview(businessId: number | string) {
    return this.#http.get<ApiResponse<BusinessReportOverview>>(
      buildApiUrl(`businesses/${businessId}/reports/overview`)
    );
  }

  getReportBookings(businessId: number | string, from?: string, to?: string) {
    let params = new HttpParams();
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    return this.#http.get<ApiResponse<BusinessReportBookings>>(
      buildApiUrl(`businesses/${businessId}/reports/bookings`),
      { params }
    );
  }

  getReportRevenue(businessId: number | string, period = 'month') {
    return this.#http.get<ApiResponse<BusinessReportRevenue>>(
      buildApiUrl(`businesses/${businessId}/reports/revenue`),
      { params: new HttpParams().set('period', period) }
    );
  }

  getReportDelivery(businessId: number | string) {
    return this.#http.get<ApiResponse<BusinessReportDelivery>>(
      buildApiUrl(`businesses/${businessId}/reports/delivery`)
    );
  }
}
