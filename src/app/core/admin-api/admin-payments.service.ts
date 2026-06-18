import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';

@Injectable({
  providedIn: 'root',
})
export class AdminPaymentsService {
  #http = inject(HttpClient);

  getAdminIntents(filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/payments/intents'), {
      params: this.toParams(filters),
    });
  }

  getAdminTransactions(filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/payments/transactions'), {
      params: this.toParams(filters),
    });
  }

  getBusinessIntents(businessId: number | string, filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${businessId}/payments/intents`),
      { params: this.toParams(filters) }
    );
  }

  getBusinessTransactions(businessId: number | string, filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${businessId}/payments/transactions`),
      { params: this.toParams(filters) }
    );
  }

  private toParams(filters: Record<string, string | number | undefined>): HttpParams {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        params = params.set(key, String(value));
      }
    });
    return params;
  }
}
