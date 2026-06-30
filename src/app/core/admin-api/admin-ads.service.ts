import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ApiResponse } from './api-response.models';
import {
  AdBanner,
  AdCampaign,
  AdCampaignPayment,
  AdCampaignQuote,
  AdPaymentIntentResult,
  CreateBannerRequest,
  CreateCampaignRequest,
  UpdateBannerRequest,
  UpdateCampaignRequest,
} from './admin-ads.models';
import { buildApiUrl } from './api-url.util';

@Injectable({ providedIn: 'root' })
export class AdminAdsService {
  #http = inject(HttpClient);

  /** @deprecated Use getAdminCampaigns */
  getGlobalAds() {
    return this.getAdminCampaigns();
  }

  getAdminCampaigns(filters: Record<string, string | number | undefined> = {}) {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') params = params.set(key, String(value));
    }
    return this.#http.get<ApiResponse<AdCampaign[]>>(buildApiUrl('admin/ads/campaigns'), { params });
  }

  getAdminCampaignById(campaignId: number | string) {
    return this.#http.get<ApiResponse<AdCampaign>>(buildApiUrl(`admin/ads/campaigns/${campaignId}`));
  }

  getAdminAdPayments(filters: Record<string, string | number | undefined> = {}) {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') params = params.set(key, String(value));
    }
    return this.#http.get<ApiResponse<AdCampaignPayment[]>>(buildApiUrl('admin/ads/payments'), { params });
  }

  forcePauseCampaign(campaignId: number | string) {
    return this.#http.patch<ApiResponse<unknown>>(buildApiUrl(`admin/ads/campaigns/${campaignId}/force-pause`), {});
  }

  forceResumeCampaign(campaignId: number | string) {
    return this.#http.patch<ApiResponse<unknown>>(buildApiUrl(`admin/ads/campaigns/${campaignId}/force-resume`), {});
  }

  suspendCampaign(campaignId: number | string, reason: string) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/ads/campaigns/${campaignId}/suspend`), { reason });
  }

  reactivateCampaign(campaignId: number | string) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/ads/campaigns/${campaignId}/reactivate`), {});
  }

  rejectCampaign(campaignId: number | string, reason: string) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/ads/campaigns/${campaignId}/reject`), { reason });
  }

  createCampaign(businessId: number | string, payload: CreateCampaignRequest) {
    return this.#http.post<ApiResponse<AdCampaign>>(
      buildApiUrl(`businesses/${businessId}/ads/campaigns`),
      payload
    );
  }

  getCampaigns(businessId: number | string) {
    return this.#http.get<ApiResponse<AdCampaign[]>>(
      buildApiUrl(`businesses/${businessId}/ads/campaigns`)
    );
  }

  getCampaignById(businessId: number | string, campaignId: number | string) {
    return this.#http.get<ApiResponse<AdCampaign>>(
      buildApiUrl(`businesses/${businessId}/ads/campaigns/${campaignId}`)
    );
  }

  updateCampaign(businessId: number | string, campaignId: number | string, payload: UpdateCampaignRequest) {
    return this.#http.put<ApiResponse<AdCampaign>>(
      buildApiUrl(`businesses/${businessId}/ads/campaigns/${campaignId}`),
      payload
    );
  }

  deleteCampaign(businessId: number | string, campaignId: number | string) {
    return this.#http.delete<ApiResponse<void>>(
      buildApiUrl(`businesses/${businessId}/ads/campaigns/${campaignId}`)
    );
  }

  quoteCampaign(businessId: number | string, campaignId: number | string) {
    return this.#http.post<ApiResponse<AdCampaignQuote>>(
      buildApiUrl(`businesses/${businessId}/ads/campaigns/${campaignId}/quote`),
      {}
    );
  }

  createPaymentIntent(businessId: number | string, campaignId: number | string) {
    return this.#http.post<ApiResponse<AdPaymentIntentResult>>(
      buildApiUrl(`businesses/${businessId}/ads/campaigns/${campaignId}/payment-intent`),
      {}
    );
  }

  publishAfterPayment(businessId: number | string, campaignId: number | string) {
    return this.#http.post<ApiResponse<AdCampaign>>(
      buildApiUrl(`businesses/${businessId}/ads/campaigns/${campaignId}/publish-after-payment`),
      {}
    );
  }

  createBanner(businessId: number | string, campaignId: number | string, payload: CreateBannerRequest) {
    return this.#http.post<ApiResponse<AdBanner>>(
      buildApiUrl(`businesses/${businessId}/ads/campaigns/${campaignId}/banners`),
      payload
    );
  }

  getBanners(businessId: number | string, campaignId: number | string) {
    return this.#http.get<ApiResponse<AdBanner[]>>(
      buildApiUrl(`businesses/${businessId}/ads/campaigns/${campaignId}/banners`)
    );
  }

  updateBanner(
    businessId: number | string,
    campaignId: number | string,
    bannerId: number | string,
    payload: UpdateBannerRequest
  ) {
    return this.#http.put<ApiResponse<AdBanner>>(
      buildApiUrl(`businesses/${businessId}/ads/campaigns/${campaignId}/banners/${bannerId}`),
      payload
    );
  }

  deleteBanner(
    businessId: number | string,
    campaignId: number | string,
    bannerId: number | string
  ) {
    return this.#http.delete<ApiResponse<void>>(
      buildApiUrl(`businesses/${businessId}/ads/campaigns/${campaignId}/banners/${bannerId}`)
    );
  }
}
