import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import { Bonus, BonusAnalytics, BonusListFilters, BonusPayload } from './admin-bonuses.models';

@Injectable({ providedIn: 'root' })
export class AdminBonusesService {
  #http = inject(HttpClient);

  listBusinessBonuses(businessId: number | string) {
    return this.#http.get<ApiResponse<Bonus[]>>(buildApiUrl(`businesses/${businessId}/bonuses`));
  }

  getBusinessBonus(businessId: number | string, bonusId: number | string) {
    return this.#http.get<ApiResponse<Bonus>>(buildApiUrl(`businesses/${businessId}/bonuses/${bonusId}`));
  }

  createBonus(businessId: number | string, payload: BonusPayload) {
    return this.#http.post<ApiResponse<Bonus>>(buildApiUrl(`businesses/${businessId}/bonuses`), payload);
  }

  updateBonus(businessId: number | string, bonusId: number | string, payload: BonusPayload) {
    return this.#http.put<ApiResponse<Bonus>>(buildApiUrl(`businesses/${businessId}/bonuses/${bonusId}`), payload);
  }

  activateBonus(businessId: number | string, bonusId: number | string) {
    return this.#http.patch<ApiResponse<Bonus>>(buildApiUrl(`businesses/${businessId}/bonuses/${bonusId}/activate`), {});
  }

  pauseBonus(businessId: number | string, bonusId: number | string) {
    return this.#http.patch<ApiResponse<Bonus>>(buildApiUrl(`businesses/${businessId}/bonuses/${bonusId}/pause`), {});
  }

  deleteBonus(businessId: number | string, bonusId: number | string) {
    return this.#http.delete<ApiResponse<unknown>>(buildApiUrl(`businesses/${businessId}/bonuses/${bonusId}`));
  }

  getBonusAnalytics(businessId: number | string, bonusId: number | string) {
    return this.#http.get<ApiResponse<BonusAnalytics>>(
      buildApiUrl(`businesses/${businessId}/bonuses/${bonusId}/analytics`)
    );
  }

  listAdminBonuses(filters: BonusListFilters = {}) {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') params = params.set(key, String(value));
    }
    return this.#http.get<ApiResponse<Bonus[]>>(buildApiUrl('admin/bonuses'), { params });
  }
}
