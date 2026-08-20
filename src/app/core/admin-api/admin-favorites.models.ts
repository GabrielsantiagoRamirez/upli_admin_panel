export interface FavoriteBusinessStat {
  businessId?: number | string;
  businessName?: string;
  businessCiervoId?: string;
  category?: string;
  country?: string;
  city?: string;
  zone?: string;
  totalFavorites?: number;
  favoriteCount?: number;
  uniqueUsers?: number;
  rank?: number;
  [key: string]: unknown;
}

export interface FavoriteStatsSummary {
  totalFavorites?: number;
  uniqueUsers?: number;
  uniqueBusinesses?: number;
  businessCount?: number;
  topBusinesses?: FavoriteBusinessStat[];
  items?: FavoriteBusinessStat[];
  [key: string]: unknown;
}

export interface FavoriteStatsFilters {
  country?: string;
  city?: string;
  zone?: string;
  category?: string;
  categoryId?: string | number;
  page?: number;
  pageSize?: number;
}
