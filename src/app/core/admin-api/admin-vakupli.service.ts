import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { VakupliContributionRow, VakupliGroupFilters, VakupliGroupRow } from './admin-vakupli.models';
import { buildApiUrl } from './api-url.util';

@Injectable({ providedIn: 'root' })
export class AdminVakupliService {
  #http = inject(HttpClient);

  getGroups(filters: VakupliGroupFilters = {}) {
    return this.#http.get<ApiResponse<VakupliGroupRow[] | { items: VakupliGroupRow[]; total?: number }>>(
      buildApiUrl('admin/vakupli/groups'),
      { params: this.toParams(filters) }
    );
  }

  getContributions(groupId: number | string) {
    return this.#http.get<ApiResponse<VakupliContributionRow[]>>(
      buildApiUrl(`admin/vakupli/groups/${groupId}/contributions`)
    );
  }

  private toParams(filters: VakupliGroupFilters): HttpParams {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return params;
  }
}
