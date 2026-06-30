import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import {
  AdminProductFilters,
  AdminProductRow,
  ModerationActionRequest,
  PagedResult,
} from './admin-paid-content.models';
import { buildApiUrl } from './api-url.util';

@Injectable({ providedIn: 'root' })
export class AdminProductsService {
  #http = inject(HttpClient);

  list(filters: AdminProductFilters = {}) {
    return this.#http.get<ApiResponse<PagedResult<AdminProductRow> | AdminProductRow[]>>(
      buildApiUrl('admin/products'),
      { params: this.toParams(filters) }
    );
  }

  getById(productId: number | string) {
    return this.#http.get<ApiResponse<AdminProductRow>>(buildApiUrl(`admin/products/${productId}`));
  }

  suspend(productId: number | string, reason: string) {
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`admin/products/${productId}/suspend`),
      { reason } satisfies ModerationActionRequest
    );
  }

  reactivate(productId: number | string) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/products/${productId}/reactivate`), {});
  }

  hide(productId: number | string, reason?: string) {
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`admin/products/${productId}/hide`),
      reason ? { reason } satisfies ModerationActionRequest : {}
    );
  }

  private toParams(filters: AdminProductFilters): HttpParams {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return params;
  }
}
