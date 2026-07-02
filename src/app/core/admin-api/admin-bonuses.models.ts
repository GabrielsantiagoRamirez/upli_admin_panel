export const BONUS_STATUSES = [
  'DRAFT',
  'PENDING_PAYMENT',
  'PAID',
  'ACTIVE',
  'PAUSED',
  'EXPIRED',
  'SOLD_OUT',
  'DELETED',
] as const;

export const BONUS_TYPES = [
  'DISCOUNT',
  'CASHBACK',
  'TWO_FOR_ONE',
  'FREE_ENTRY',
  'GIFT',
  'COUPON',
  'PROMO_CODE',
] as const;

export type BonusStatus = (typeof BONUS_STATUSES)[number];
export type BonusType = (typeof BONUS_TYPES)[number];

export interface Bonus {
  id?: number | string;
  businessId?: number | string;
  businessName?: string;
  businessCiervoId?: string;
  ownerName?: string;
  title?: string;
  description?: string;
  type?: BonusType | string;
  discountType?: string;
  discountValue?: number;
  minPurchaseAmount?: number;
  maxDiscountAmount?: number;
  startDate?: string;
  endDate?: string;
  totalQuantity?: number;
  perUserLimit?: number;
  paymentMethods?: string[];
  country?: string;
  city?: string;
  zone?: string;
  status?: BonusStatus | string;
  claimedCount?: number;
  redeemedCount?: number;
  expiredCount?: number;
  activeCount?: number;
  [key: string]: unknown;
}

export interface BonusAnalytics {
  claimed?: number;
  redeemed?: number;
  expired?: number;
  active?: number;
  remaining?: number;
  conversionRate?: number;
  [key: string]: unknown;
}

export interface BonusPayload {
  title: string;
  description?: string;
  type: string;
  discountType?: string;
  discountValue?: number;
  minPurchaseAmount?: number;
  maxDiscountAmount?: number;
  startDate?: string;
  endDate?: string;
  totalQuantity?: number;
  perUserLimit?: number;
  paymentMethods?: string[];
  country?: string;
  city?: string;
  zone?: string;
}

export interface BonusListFilters {
  page?: number;
  pageSize?: number;
  businessId?: string | number;
  businessCiervoId?: string;
  status?: string;
  city?: string;
  country?: string;
  zone?: string;
  type?: string;
}

export function bonusStatusLabel(status: unknown): string {
  const map: Record<string, string> = {
    DRAFT: 'Borrador',
    PENDING_PAYMENT: 'Pago pendiente',
    PAID: 'Pagado',
    ACTIVE: 'Activo',
    PAUSED: 'Pausado',
    EXPIRED: 'Vencido',
    SOLD_OUT: 'Agotado',
    DELETED: 'Eliminado',
  };
  const key = String(status ?? '').toUpperCase();
  return map[key] ?? String(status ?? '-');
}

export function bonusTypeLabel(type: unknown): string {
  const map: Record<string, string> = {
    DISCOUNT: 'Descuento',
    CASHBACK: 'Cashback',
    TWO_FOR_ONE: '2x1',
    FREE_ENTRY: 'Entrada gratis',
    GIFT: 'Regalo',
    COUPON: 'Cupón',
    PROMO_CODE: 'Código promo',
  };
  const key = String(type ?? '').toUpperCase();
  return map[key] ?? String(type ?? '-');
}
