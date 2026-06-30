import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { BusinessFinancialSummary } from './admin-paid-content.models';
import { buildApiUrl } from './api-url.util';

@Injectable({ providedIn: 'root' })
export class AdminBusinessFinancialService {
  #http = inject(HttpClient);

  getFinancialSummary(businessId: number | string) {
    return this.#http.get<ApiResponse<BusinessFinancialSummary>>(
      buildApiUrl(`admin/businesses/${businessId}/financial-summary`)
    );
  }
}
