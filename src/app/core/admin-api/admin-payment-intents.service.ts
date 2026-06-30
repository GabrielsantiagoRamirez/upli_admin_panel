import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import {
  AdminPaymentIntentFilters,
  AdminPaymentIntentSummary,
  PagedResult,
} from './admin-paid-content.models';
import { buildApiUrl } from './api-url.util';

@Injectable({ providedIn: 'root' })
export class AdminPaymentIntentsService {
  #http = inject(HttpClient);

  list(filters: AdminPaymentIntentFilters = {}) {
    return this.#http.get<ApiResponse<PagedResult<AdminPaymentIntentSummary> | AdminPaymentIntentSummary[]>>(
      buildApiUrl('admin/payment-intents'),
      { params: this.toParams(filters) }
    );
  }

  getById(paymentIntentId: number | string) {
    return this.#http.get<ApiResponse<AdminPaymentIntentSummary>>(
      buildApiUrl(`admin/payment-intents/${paymentIntentId}`)
    );
  }

  private toParams(filters: AdminPaymentIntentFilters): HttpParams {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return params;
  }
}
