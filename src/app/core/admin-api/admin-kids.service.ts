import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { AdminKidsApproval, AdminKidsCard, AdminKidsFilters } from './admin-kids.models';
import { buildApiUrl } from './api-url.util';

@Injectable({ providedIn: 'root' })
export class AdminKidsService {
  #http = inject(HttpClient);

  getCards(filters: AdminKidsFilters = { take: 100 }) {
    return this.#http.get<ApiResponse<AdminKidsCard[]>>(buildApiUrl('admin/kids/cards'), {
      params: this.toParams(filters),
    });
  }

  getApprovals(filters: AdminKidsFilters = { take: 100 }) {
    return this.#http.get<ApiResponse<AdminKidsApproval[]>>(buildApiUrl('admin/kids/approvals'), {
      params: this.toParams(filters),
    });
  }

  private toParams(filters: AdminKidsFilters): HttpParams {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return params;
  }
}
