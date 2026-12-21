import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import {
  PagedResult,
  ProductCommissionFilters,
  ProductCommissionRow,
  ProductSaleRow,
} from './admin-paid-content.models';
import { buildApiUrl } from './api-url.util';

@Injectable({ providedIn: 'root' })
export class AdminProductCommissionsService {
  #http = inject(HttpClient);

  getCommissions(filters: ProductCommissionFilters = {}) {
    return this.#http.get<ApiResponse<PagedResult<ProductCommissionRow> | ProductCommissionRow[]>>(
      buildApiUrl('admin/product-commissions'),
      { params: this.toParams(filters) }
    );
  }

  getSales(filters: ProductCommissionFilters = {}) {
    return this.#http.get<ApiResponse<PagedResult<ProductSaleRow> | ProductSaleRow[]>>(
      buildApiUrl('admin/product-sales'),
      { params: this.toParams(filters) }
    );
  }

  private toParams(filters: ProductCommissionFilters): HttpParams {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return params;
  }
}
