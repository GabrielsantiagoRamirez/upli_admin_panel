import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import {
  AdminKidsQrApproval,
  AdminKidsQrMetrics,
  AdminKidsQrSession,
} from './admin-kids-qr.models';
import { normalizeKidsQrTake } from './admin-kids-qr.util';
import { buildApiUrl } from './api-url.util';

@Injectable({ providedIn: 'root' })
export class AdminKidsQrService {
  #http = inject(HttpClient);

  getSessions(take = 100) {
    const params = new HttpParams().set('take', String(normalizeKidsQrTake(take)));
    return this.#http.get<ApiResponse<AdminKidsQrSession[]>>(
      buildApiUrl('admin/kids-qr/sessions'),
      { params }
    );
  }

  getApprovals(take = 100) {
    const params = new HttpParams().set('take', String(normalizeKidsQrTake(take)));
    return this.#http.get<ApiResponse<AdminKidsQrApproval[]>>(
      buildApiUrl('admin/kids-qr/approvals'),
      { params }
    );
  }

  getMetrics() {
    return this.#http.get<ApiResponse<AdminKidsQrMetrics>>(
      buildApiUrl('admin/kids-qr/metrics')
    );
  }

  expireSession(publicSessionId: string) {
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`admin/kids-qr/sessions/${encodeURIComponent(publicSessionId)}/expire`),
      {}
    );
  }
}
