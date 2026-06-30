import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import {
  AutoPublicationAuditFilters,
  AutoPublicationAuditItem,
  BusinessContentAuditFilters,
  BusinessContentAuditItem,
  PagedResult,
} from './admin-paid-content.models';
import { buildApiUrl } from './api-url.util';

@Injectable({ providedIn: 'root' })
export class AdminContentAuditService {
  #http = inject(HttpClient);

  getBusinessContentAudit(filters: BusinessContentAuditFilters = {}) {
    return this.#http.get<ApiResponse<PagedResult<BusinessContentAuditItem> | BusinessContentAuditItem[]>>(
      buildApiUrl('admin/business-content-audit'),
      { params: this.toParams(filters) }
    );
  }

  getAutoPublications(filters: AutoPublicationAuditFilters = {}) {
    return this.#http.get<ApiResponse<PagedResult<AutoPublicationAuditItem> | AutoPublicationAuditItem[]>>(
      buildApiUrl('admin/audit/auto-publications'),
      { params: this.toParams(filters) }
    );
  }

  private toParams(filters: Record<string, string | number | boolean | undefined>): HttpParams {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') {
        params = params.set(key, String(value));
      }
    }
    return params;
  }
}
