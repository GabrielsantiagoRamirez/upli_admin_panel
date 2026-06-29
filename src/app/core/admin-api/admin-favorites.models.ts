export interface FavoriteBusinessStat {
  businessId?: number | string;
  businessName?: string;
  category?: string;
  country?: string;
  city?: string;
  zone?: string;
  totalFavorites?: number;
  uniqueUsers?: number;
  rank?: number;
  [key: string]: unknown;
}

export interface FavoriteStatsSummary {
  totalFavorites?: number;
  uniqueUsers?: number;
  businessCount?: number;
  items?: FavoriteBusinessStat[];
  [key: string]: unknown;
}

export interface FavoriteStatsFilters {
  country?: string;
  city?: string;
  zone?: string;
  category?: string;
  page?: number;
  pageSize?: number;
}
