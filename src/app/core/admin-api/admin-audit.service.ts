import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { AuditLog, AuditLogFilters } from './admin-audit.models';
import { buildApiUrl } from './api-url.util';

@Injectable({
  providedIn: 'root',
})
export class AdminAuditService {
  #http = inject(HttpClient);

  getLogs(filters: AuditLogFilters = {}) {
    return this.#http.get<ApiResponse<AuditLog[]>>(buildApiUrl('admin/audit-logs'), {
      params: this.toParams(filters),
    });
  }

  getLogById(id: number | string) {
    return this.#http.get<ApiResponse<AuditLog>>(
      buildApiUrl(`admin/audit-logs/${id}`)
    );
  }

  private toParams(filters: AuditLogFilters): HttpParams {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        params = params.set(key, String(value));
      }
    });
    return params;
  }
}
