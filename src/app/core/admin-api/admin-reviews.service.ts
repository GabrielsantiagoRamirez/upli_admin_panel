import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ApiResponse } from './api-response.models';
import { ModerateReviewRequest } from './admin-reviews.models';
import { buildApiUrl } from './api-url.util';

@Injectable({
  providedIn: 'root',
})
export class AdminReviewsService {
  #http = inject(HttpClient);

  moderateReview(id: number | string, payload: ModerateReviewRequest) {
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`reviews/${id}/moderate`),
      payload
    );
  }
}
