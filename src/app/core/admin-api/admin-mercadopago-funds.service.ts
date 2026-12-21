import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import {
  BusinessMercadoPagoFunds,
  MercadoPagoAdminSummary,
  MercadoPagoRequestFilters,
  MercadoPagoRequestRow,
  MercadoPagoSummaryFilters,
} from './admin-mercadopago-funds.models';
import { PagedResult } from './admin-paid-content.models';

@Injectable({ providedIn: 'root' })
export class AdminMercadoPagoFundsService {
  #http = inject(HttpClient);

  getBusinessFunds(businessId: string | number) {
    return this.#http.get<ApiResponse<BusinessMercadoPagoFunds>>(
      buildApiUrl(`businesses/${businessId}/mercadopago/funds`)
    );
  }

  getAdminRequests(filters: MercadoPagoRequestFilters = {}) {
    return this.#http.get<ApiResponse<PagedResult<MercadoPagoRequestRow> | MercadoPagoRequestRow[]>>(
      buildApiUrl('admin/mercadopago/requests'),
      {
        params: this.toParams(filters),
      }
    );
  }

  getAdminSummary(filters: MercadoPagoSummaryFilters = {}) {
    return this.#http.get<ApiResponse<MercadoPagoAdminSummary>>(buildApiUrl('admin/mercadopago/summary'), {
      params: this.toParams(filters),
    });
  }

  private toParams(filters: Record<string, string | number | undefined>): HttpParams {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        params = params.set(key, String(value));
      }
    }
    return params;
  }
}
