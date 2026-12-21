export const AD_CAMPAIGN_STATUSES = [
  'DRAFT',
  'PENDING_PAYMENT',
  'PAID',
  'SCHEDULED',
  'ACTIVE',
  'PAUSED',
  'FINISHED',
  'EXPIRED',
  'PAYMENT_FAILED',
  'REJECTED_BY_AUTOMATION',
] as const;

export type AdCampaignStatus = (typeof AD_CAMPAIGN_STATUSES)[number];

export interface AdCampaign {
  id?: number | string;
  businessId?: number | string;
  businessName?: string;
  name?: string;
  description?: string;
  status?: AdCampaignStatus | string;
  statusName?: string;
  startsAt?: string;
  endsAt?: string;
  startDate?: string;
  endDate?: string;
  paidAt?: string | null;
  publishedAt?: string | null;
  cities?: string[];
  radiusKm?: number;
  isFeatured?: boolean;
  bannerCount?: number;
  paymentIntentId?: number | string | null;
  [key: string]: unknown;
}

export interface AdBanner {
  id?: number | string;
  campaignId?: number | string;
  title?: string;
  imageUrl?: string;
  image?: string;
  targetUrl?: string;
  url?: string;
  cta?: string;
  placement?: string;
  city?: string;
  [key: string]: unknown;
}

export interface AdCampaignQuote {
  durationDays?: number;
  bannerCount?: number;
  cities?: string[];
  radiusKm?: number;
  isFeatured?: boolean;
  subtotal?: number;
  taxRate?: number;
  taxAmount?: number;
  total?: number;
  currency?: string;
  breakdown?: Array<{ label?: string; amount?: number }>;
  [key: string]: unknown;
}

export interface AdPaymentIntentResult {
  paymentIntentId?: number | string;
  checkoutUrl?: string;
  status?: string;
  [key: string]: unknown;
}

export interface AdCampaignPayment {
  id?: number | string;
  campaignId?: number | string;
  campaignName?: string;
  businessId?: number | string;
  businessName?: string;
  paymentIntentId?: number | string;
  amount?: number;
  currency?: string;
  status?: string;
  paidAt?: string | null;
  createdAt?: string;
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

export const MAX_BANNERS_PER_CAMPAIGN = 5;

export function adStatusLabel(status: unknown): string {
  const map: Record<string, string> = {
    DRAFT: 'Borrador',
    PENDING_PAYMENT: 'Pago pendiente',
    PAID: 'Pagada',
    SCHEDULED: 'Programada',
    ACTIVE: 'Activa',
    PAUSED: 'Pausada',
    FINISHED: 'Finalizada',
    EXPIRED: 'Expirada',
    PAYMENT_FAILED: 'Pago fallido',
    REJECTED_BY_AUTOMATION: 'Rechazada (auto)',
  };
  const key = String(status ?? '').toUpperCase();
  return map[key] ?? String(status ?? '-');
}

export function adStatusClass(status: unknown): string {
  const key = String(status ?? '').toUpperCase();
  if (['ACTIVE', 'PAID', 'SCHEDULED'].includes(key)) return 'status-ok';
  if (['PENDING_PAYMENT', 'DRAFT'].includes(key)) return 'status-pending';
  if (['PAUSED', 'FINISHED', 'EXPIRED'].includes(key)) return 'status-muted';
  return 'status-error';
}
