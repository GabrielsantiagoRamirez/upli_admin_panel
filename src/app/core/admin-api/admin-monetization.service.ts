import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { MonetizationDashboard } from './admin-paid-content.models';
import { buildApiUrl } from './api-url.util';

@Injectable({ providedIn: 'root' })
export class AdminMonetizationService {
  #http = inject(HttpClient);

  getDashboard() {
    return this.#http.get<ApiResponse<MonetizationDashboard>>(buildApiUrl('admin/dashboard/monetization'));
  }
}
