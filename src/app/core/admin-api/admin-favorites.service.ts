import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import { FavoriteStatsFilters, FavoriteStatsSummary } from './admin-favorites.models';

@Injectable({ providedIn: 'root' })
export class AdminFavoritesService {
  #http = inject(HttpClient);

  getStats(filters: FavoriteStatsFilters = {}) {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value === undefined || value === null || value === '') continue;
      const paramKey = key === 'category' ? 'categoryId' : key;
      if (paramKey === 'categoryId' || paramKey !== 'category') {
        params = params.set(paramKey, String(value));
      }
    }
    return this.#http.get<ApiResponse<FavoriteStatsSummary>>(buildApiUrl('admin/favorite-businesses/stats'), { params });
  }
}
