import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import {
  AdminReviewsFilters,
  AdminReviewsPage,
  ModerateReviewRequest,
} from './admin-reviews.models';
import { buildApiUrl } from './api-url.util';

@Injectable({
  providedIn: 'root',
})
export class AdminReviewsService {
  #http = inject(HttpClient);

  getAdminReviews(filters: AdminReviewsFilters = {}) {
    let params = new HttpParams();
    if (filters.status) params = params.set('status', filters.status);
    if (filters.page) params = params.set('page', String(filters.page));
    if (filters.pageSize) params = params.set('pageSize', String(filters.pageSize));
    if (filters.businessId !== undefined && filters.businessId !== '') {
      params = params.set('businessId', String(filters.businessId));
    }
    return this.#http.get<ApiResponse<AdminReviewsPage>>(
      buildApiUrl('admin/reviews'),
      { params }
    );
  }

  moderateReview(id: number | string, payload: ModerateReviewRequest) {
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`reviews/${id}/moderate`),
      payload
    );
  }
}
