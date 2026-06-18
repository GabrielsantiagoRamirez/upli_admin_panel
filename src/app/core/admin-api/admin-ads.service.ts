import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ApiResponse } from './api-response.models';
import {
  AdBanner,
  AdCampaign,
  CreateBannerRequest,
  CreateCampaignRequest,
  UpdateBannerRequest,
  UpdateCampaignRequest,
} from './admin-ads.models';
import { buildApiUrl } from './api-url.util';

@Injectable({
  providedIn: 'root',
})
export class AdminAdsService {
  #http = inject(HttpClient);

  getGlobalAds() {
    return this.#http.get<ApiResponse<AdCampaign[]>>(buildApiUrl('admin/ads'));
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

  updateCampaign(
    businessId: number | string,
    campaignId: number | string,
    payload: UpdateCampaignRequest
  ) {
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

  createBanner(
    businessId: number | string,
    campaignId: number | string,
    payload: CreateBannerRequest
  ) {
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
      buildApiUrl(
        `businesses/${businessId}/ads/campaigns/${campaignId}/banners/${bannerId}`
      ),
      payload
    );
  }

  deleteBanner(
    businessId: number | string,
    campaignId: number | string,
    bannerId: number | string
  ) {
    return this.#http.delete<ApiResponse<void>>(
      buildApiUrl(
        `businesses/${businessId}/ads/campaigns/${campaignId}/banners/${bannerId}`
      )
    );
  }

  approveCampaign(campaignId: number | string) {
    return this.#http.post<ApiResponse<void>>(
      buildApiUrl(`admin/ads/campaigns/${campaignId}/approve`),
      {}
    );
  }

  rejectCampaign(campaignId: number | string, note: string) {
    const params = new HttpParams().set('note', note);
    return this.#http.post<ApiResponse<void>>(
      buildApiUrl(`admin/ads/campaigns/${campaignId}/reject`),
      {},
      { params }
    );
  }

  suspendCampaign(campaignId: number | string, note: string) {
    const params = new HttpParams().set('note', note);
    return this.#http.post<ApiResponse<void>>(
      buildApiUrl(`admin/ads/campaigns/${campaignId}/suspend`),
      {},
      { params }
    );
  }
}
