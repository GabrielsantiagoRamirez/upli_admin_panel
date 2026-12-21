import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import { CreatePaymentEngineRequest, PaymentEngineRequestRow } from './admin-payment-engine.models';

@Injectable({ providedIn: 'root' })
export class AdminPaymentEngineService {
  #http = inject(HttpClient);

  listAdminRequests(filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<PaymentEngineRequestRow[]>>(
      buildApiUrl('v1/admin/payments/requests'),
      { params: this.toParams(filters) }
    );
  }

  createBusinessRequest(payload: CreatePaymentEngineRequest) {
    return this.#http.post<ApiResponse<PaymentEngineRequestRow>>(
      buildApiUrl('v1/business/payments/requests'),
      payload
    );
  }

  listBusinessSent() {
    return this.#http.get<ApiResponse<PaymentEngineRequestRow[]>>(
      buildApiUrl('v1/business/payments/requests/sent')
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
