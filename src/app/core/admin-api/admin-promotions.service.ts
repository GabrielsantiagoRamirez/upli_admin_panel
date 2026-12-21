import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {
  MarketplaceDashboard,
  Promotion,
  PromotionAnalytics,
  PromotionMediaBundle,
  PromotionPayload,
  PromotionPaymentCheckout,
  PromotionPaymentIntentRequest,
  PromotionQuote,
  PromotionScheduleRequest,
} from './admin-promotions.models';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';

@Injectable({ providedIn: 'root' })
export class AdminPromotionsService {
  #http = inject(HttpClient);

  list(businessId: number | string) {
    return this.#http.get<ApiResponse<Promotion[]>>(buildApiUrl(`businesses/${businessId}/promotions`));
  }

  get(businessId: number | string, promotionId: number | string) {
    return this.#http.get<ApiResponse<Promotion>>(
      buildApiUrl(`businesses/${businessId}/promotions/${promotionId}`)
    );
  }

  create(businessId: number | string, payload: PromotionPayload) {
    return this.#http.post<ApiResponse<Promotion>>(
      buildApiUrl(`businesses/${businessId}/promotions`),
      payload
    );
  }

  update(businessId: number | string, promotionId: number | string, payload: PromotionPayload) {
    return this.#http.put<ApiResponse<Promotion>>(
      buildApiUrl(`businesses/${businessId}/promotions/${promotionId}`),
      payload
    );
  }

  delete(businessId: number | string, promotionId: number | string) {
    return this.#http.delete<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${businessId}/promotions/${promotionId}`)
    );
  }

  schedule(businessId: number | string, promotionId: number | string, body: PromotionScheduleRequest) {
    return this.#http.post<ApiResponse<Promotion>>(
      buildApiUrl(`businesses/${businessId}/promotions/${promotionId}/schedule`),
      body
    );
  }

  pause(businessId: number | string, promotionId: number | string) {
    return this.#http.patch<ApiResponse<Promotion>>(
      buildApiUrl(`businesses/${businessId}/promotions/${promotionId}/pause`),
      {}
    );
  }

  activate(businessId: number | string, promotionId: number | string) {
    return this.#http.patch<ApiResponse<Promotion>>(
      buildApiUrl(`businesses/${businessId}/promotions/${promotionId}/activate`),
      {}
    );
  }

  analytics(businessId: number | string, promotionId: number | string) {
    return this.#http.get<ApiResponse<PromotionAnalytics>>(
      buildApiUrl(`businesses/${businessId}/promotions/${promotionId}/analytics`)
    );
  }

  quote(businessId: number | string, promotionId: number | string) {
    return this.#http.post<ApiResponse<PromotionQuote>>(
      buildApiUrl(`businesses/${businessId}/promotions/${promotionId}/quote`),
      {}
    );
  }

  createPaymentIntent(
    businessId: number | string,
    promotionId: number | string,
    body: PromotionPaymentIntentRequest
  ) {
    return this.#http.post<ApiResponse<PromotionPaymentCheckout>>(
      buildApiUrl(`businesses/${businessId}/promotions/${promotionId}/payment-intent`),
      body
    );
  }

  listMedia(businessId: number | string, promotionId: number | string) {
    return this.#http.get<ApiResponse<PromotionMediaBundle>>(
      buildApiUrl(`businesses/${businessId}/promotions/${promotionId}/media`)
    );
  }

  uploadImage(businessId: number | string, promotionId: number | string, file: File) {
    const body = new FormData();
    body.append('image', file);
    return this.#http.post<ApiResponse<PromotionMediaBundle>>(
      buildApiUrl(`businesses/${businessId}/promotions/${promotionId}/images`),
      body
    );
  }

  deleteImage(businessId: number | string, promotionId: number | string, imageId: number | string) {
    return this.#http.delete<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${businessId}/promotions/${promotionId}/images/${imageId}`)
    );
  }

  uploadVideo(
    businessId: number | string,
    promotionId: number | string,
    file: File,
    durationSeconds?: number | null
  ) {
    const body = new FormData();
    body.append('video', file);
    if (durationSeconds != null && Number.isFinite(durationSeconds)) {
      body.append('durationSeconds', String(durationSeconds));
    }
    return this.#http.post<ApiResponse<PromotionMediaBundle>>(
      buildApiUrl(`businesses/${businessId}/promotions/${promotionId}/video`),
      body
    );
  }

  deleteVideo(businessId: number | string, promotionId: number | string) {
    return this.#http.delete<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${businessId}/promotions/${promotionId}/video`)
    );
  }

  dashboard(businessId: number | string) {
    return this.#http.get<ApiResponse<MarketplaceDashboard>>(
      buildApiUrl(`businesses/${businessId}/marketplace/dashboard`)
    );
  }

  statistics(businessId: number | string) {
    return this.#http.get<ApiResponse<MarketplaceDashboard>>(
      buildApiUrl(`businesses/${businessId}/marketplace/statistics`)
    );
  }
}
