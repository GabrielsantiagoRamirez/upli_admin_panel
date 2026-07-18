import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import { MasterMovieEventPage, MasterMovieHistoryPage } from './master-movie.models';

@Injectable({ providedIn: 'root' })
export class MasterMovieService {
  private readonly http = inject(HttpClient);

  history(page = 1, pageSize = 20) {
    const params = new HttpParams()
      .set('page', Math.max(1, page))
      .set('pageSize', Math.min(100, Math.max(1, pageSize)));
    return this.http.get<ApiResponse<MasterMovieHistoryPage>>(
      buildApiUrl('v1/movie/history'),
      { params }
    );
  }

  events(cursor = 0, take = 100) {
    const params = new HttpParams()
      .set('cursor', Math.max(0, cursor))
      .set('take', Math.min(200, Math.max(1, take)));
    return this.http.get<ApiResponse<MasterMovieEventPage>>(
      buildApiUrl('v1/movie/events'),
      { params }
    );
  }
}
