export interface AdCampaign {
  id?: number | string;
  businessId?: number | string;
  status?: string;
  [key: string]: unknown;
}

export interface AdBanner {
  id?: number | string;
  campaignId?: number | string;
  [key: string]: unknown;
}

export interface CreateCampaignRequest {
  [key: string]: unknown;
}

export interface UpdateCampaignRequest {
  [key: string]: unknown;
}

export interface CreateBannerRequest {
  [key: string]: unknown;
}

export interface UpdateBannerRequest {
  [key: string]: unknown;
}
