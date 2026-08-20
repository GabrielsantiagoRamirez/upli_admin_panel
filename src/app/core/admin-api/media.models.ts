export interface MediaItem {
  id: number | string;
  fileName?: string;
  isPrimary?: boolean;
  order?: number;
  sortOrder?: number;
  mediaType?: string;
}

export type MediaTarget =
  | 'business-logo'
  | 'business-cover'
  | 'business-banner'
  | 'business-gallery'
  | 'business-photos'
  | 'business-promo-video'
  | 'event'
  | 'promotion'
  | 'product'
  | 'product-gallery'
  | 'user-photo';

