import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import {
  CreateMovieRequest, MasterMovieEvent, MasterMovieEventPage,
  MasterMovieHistoryPage, MoviePaymentMethod, MovieRequest,
  validateMovieAliases, validateMovieIdempotencyKey,
} from './master-movie.models';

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
    return this.http.get<ApiResponse<MasterMovieEventPage | MasterMovieEvent[]>>(
      buildApiUrl('v1/movie/events'),
      { params }
    );
  }

  createRequest(request: CreateMovieRequest, alias: 'request' | 'requests' = 'requests') {
    const aliasIssue = validateMovieAliases(request, true);
    const keyIssue = validateMovieIdempotencyKey(request.idempotencyKey);
    if (aliasIssue || keyIssue) throw new Error(aliasIssue ?? keyIssue!);
    if (!request.showtimeId) throw new Error('showtimeId es obligatorio.');
    return this.http.post<ApiResponse<MovieRequest>>(buildApiUrl(`v1/chat/movie/${alias}`), request);
  }

  getRequest(requestId: string, alias: 'request' | 'requests' = 'requests') {
    return this.http.get<ApiResponse<MovieRequest>>(buildApiUrl(`v1/chat/movie/${alias}/${encodeURIComponent(requestId)}`));
  }

  approveRequest(requestId: string, alias: 'request' | 'requests' = 'requests') {
    return this.http.post<ApiResponse<MovieRequest>>(
      buildApiUrl(`v1/chat/movie/${alias}/${encodeURIComponent(requestId)}/approve`),
      { paymentMethod: MoviePaymentMethod.Wallet }
    );
  }

  rejectRequest(requestId: string, reason: string, alias: 'request' | 'requests' = 'requests') {
    if (reason.length > 500) throw new Error('El motivo no puede exceder 500 caracteres.');
    return this.http.post<ApiResponse<MovieRequest>>(
      buildApiUrl(`v1/chat/movie/${alias}/${encodeURIComponent(requestId)}/reject`), { reason: reason || null });
  }

  cancelRequest(requestId: string, alias: 'request' | 'requests' = 'requests') {
    return this.http.post<ApiResponse<MovieRequest>>(
      buildApiUrl(`v1/chat/movie/${alias}/${encodeURIComponent(requestId)}/cancel`), {});
  }
}
