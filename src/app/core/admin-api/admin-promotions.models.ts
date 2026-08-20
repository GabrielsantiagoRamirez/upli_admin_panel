export const PROMOTION_TYPES = ['standard', 'featured', 'flash', 'bundle'] as const;
export const CASHBACK_TYPES = ['percentage', 'fixed'] as const;
export const DAY_MODES = ['day', 'night', '24h'] as const;
export const PROMO_PAYMENT_METHODS = ['CIERVO_PAY', 'CARD', 'CASH', 'TRANSFER'] as const;
export const BENEFIT_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

export const PROMOTION_TYPE_LABELS: Record<string, string> = {
  standard: 'Estandar',
  featured: 'Destacada',
  flash: 'Flash',
  bundle: 'Pack',
};

export const CASHBACK_TYPE_LABELS: Record<string, string> = {
  percentage: 'Porcentaje',
  fixed: 'Monto fijo',
};

export const DAY_MODE_LABELS: Record<string, string> = {
  day: 'Dia',
  night: 'Noche',
  '24h': '24 horas',
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CIERVO_PAY: 'CIERVO Pay',
  CARD: 'Tarjeta',
  CASH: 'Efectivo',
  TRANSFER: 'Transferencia',
};

export const BENEFIT_DAY_LABELS: Record<string, string> = {
  mon: 'Lun',
  tue: 'Mar',
  wed: 'Mie',
  thu: 'Jue',
  fri: 'Vie',
  sat: 'Sab',
  sun: 'Dom',
};

export type PromotionType = (typeof PROMOTION_TYPES)[number] | string;
export type CashbackType = (typeof CASHBACK_TYPES)[number] | string;
export type DayMode = (typeof DAY_MODES)[number] | string;

export interface Promotion {
  id?: number | string;
  businessId?: number | string;
  title?: string;
  description?: string;
  promotionType?: PromotionType;
  startsAt?: string;
  endsAt?: string;
  dayMode?: DayMode | null;
  city?: string | null;
  isHighlighted?: boolean;
  isActive?: boolean;
  categoryId?: number | null;
  subcategoryId?: number | null;
  price?: number | null;
  offerPrice?: number | null;
  currency?: string | null;
  stock?: number | null;
  hasDelivery?: boolean;
  hasCashback?: boolean;
  cashbackType?: CashbackType | null;
  cashbackValue?: number | null;
  pointsEnabled?: boolean;
  pointsAward?: number;
  pointsMultiplier?: number;
  membershipOnly?: boolean;
  premiumOnly?: boolean;
  firstPurchaseBonus?: number;
  ciervoPayBonusPercent?: number;
  reservationEnabled?: boolean;
  pickupEnabled?: boolean;
  conditions?: string | null;
  paymentMethods?: string[];
  benefitDays?: string[];
  benefitHours?: string[];
  latitude?: number | null;
  longitude?: number | null;
  address?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  ctaType?: string | null;
  ctaValue?: string | null;
  marketplaceStatus?: string;
  approvalStatus?: number;
  isVisibleToClient?: boolean;
  viewsCount?: number;
  clicksCount?: number;
  sharesCount?: number;
  favoritesCount?: number;
  salesCount?: number;
  createdAt?: string;
  updatedAt?: string;
  rejectedReason?: string | null;
  [key: string]: unknown;
}

export interface PromotionPayload {
  title: string;
  description?: string;
  promotionType: string;
  startsAt: string;
  endsAt: string;
  dayMode?: string | null;
  city?: string | null;
  isHighlighted?: boolean;
  isActive?: boolean;
  categoryId?: number | null;
  subcategoryId?: number | null;
  price?: number | null;
  offerPrice?: number | null;
  currency?: string | null;
  stock?: number | null;
  hasDelivery?: boolean;
  hasCashback?: boolean;
  cashbackType?: string | null;
  cashbackValue?: number | null;
  pointsEnabled?: boolean;
  pointsAward?: number;
  pointsMultiplier?: number;
  membershipOnly?: boolean;
  premiumOnly?: boolean;
  firstPurchaseBonus?: number;
  ciervoPayBonusPercent?: number;
  reservationEnabled?: boolean;
  pickupEnabled?: boolean;
  conditions?: string | null;
  paymentMethods?: string[];
  benefitDays?: string[];
  benefitHours?: string[];
  latitude?: number | null;
  longitude?: number | null;
  address?: string | null;
  addressLine1?: string | null;
  addressLine2?: string | null;
  ctaType?: string | null;
  ctaValue?: string | null;
}

export interface PromotionScheduleRequest {
  inicio: string;
  fin: string;
}

export interface PromotionAnalytics {
  views?: number;
  clicks?: number;
  shares?: number;
  favorites?: number;
  sales?: number;
  conversion?: number;
  [key: string]: unknown;
}

export interface MarketplaceDashboard {
  ventas?: number;
  visualizaciones?: number;
  clics?: number;
  promociones?: number;
  cashback?: number;
  favoritos?: number;
  ordenes?: number;
  escaneosQr?: number;
  consultasCiervoId?: number;
  reservas?: number;
  pagos?: number;
  cashbackEntregado?: number;
  puntosOtorgados?: number;
  ticketPromedio?: number;
  horariosPico?: Array<{ hour?: number; visits?: number; [key: string]: unknown }>;
  [key: string]: unknown;
}

export interface PromotionMediaItem {
  id: number | string;
  url?: string;
  mediaType?: string;
  isPrimary?: boolean;
  [key: string]: unknown;
}

export interface PromotionMediaBundle {
  imagenes?: number;
  maximo?: number;
  hasVideo?: boolean;
  items?: PromotionMediaItem[];
  [key: string]: unknown;
}

export interface PromotionQuote {
  resourceType?: string;
  resourceId?: number | string;
  currency?: string;
  subtotal?: number;
  tax?: number;
  total?: number;
  breakdown?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface PromotionPaymentIntentRequest {
  paymentMethod: string;
  idempotencyKey?: string;
}

export interface PromotionPaymentCheckout {
  resourceType?: string;
  resourceId?: number | string;
  paymentIntentId?: number | string;
  currency?: string;
  subtotal?: number;
  tax?: number;
  total?: number;
  paymentMethod?: string;
  paymentStatus?: string;
  checkoutUrl?: string | null;
  description?: string;
  message?: string;
  [key: string]: unknown;
}

export function marketplaceStatusLabel(status: unknown): string {
  const map: Record<string, string> = {
    active: 'Activa',
    paused: 'Pausada',
    scheduled: 'Programada',
    expired: 'Vencida',
    draft: 'Borrador',
    pending_payment: 'Pago pendiente',
    pending: 'Pendiente',
    rejected: 'Rechazada',
    approved: 'Aprobada',
  };
  const key = String(status ?? '').toLowerCase();
  return map[key] ?? String(status ?? '-');
}

export function approvalStatusLabel(status: unknown): string {
  const numeric = Number(status);
  if (Number.isFinite(numeric)) {
    const byCode: Record<number, string> = {
      0: 'Borrador',
      1: 'Pendiente',
      2: 'Aprobada',
      3: 'Rechazada',
    };
    if (byCode[numeric]) return byCode[numeric];
  }
  const key = String(status ?? '').toLowerCase();
  const map: Record<string, string> = {
    draft: 'Borrador',
    pending: 'Pendiente',
    approved: 'Aprobada',
    rejected: 'Rechazada',
    '1': 'Pendiente',
    '2': 'Aprobada',
    '3': 'Rechazada',
  };
  return map[key] ?? String(status ?? 'Sin revision');
}

export function visibilityHint(item: {
  isActive?: boolean;
  isVisibleToClient?: boolean;
  marketplaceStatus?: string;
  approvalStatus?: number | string;
  rejectedReason?: string | null;
}): string {
  if (item.rejectedReason) return `Rechazada: ${item.rejectedReason}`;
  const approval = approvalStatusLabel(item.approvalStatus).toLowerCase();
  if (approval.includes('pendiente')) return 'Pendiente de aprobacion: aun no visible en la app.';
  if (approval.includes('rechaz')) return 'Rechazada: no visible en la app.';
  if (item.isVisibleToClient === false) return 'No visible al cliente todavia.';
  if (item.isActive === false) return 'Inactiva / pausada.';
  const market = String(item.marketplaceStatus ?? '').toLowerCase();
  if (market && market !== 'active') return `Estado marketplace: ${marketplaceStatusLabel(market)}.`;
  return 'Visible en app si esta vigente y aprobada.';
}

export function emptyPromotionPayload(): PromotionPayload {
  const now = new Date();
  const end = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  return {
    title: '',
    description: '',
    promotionType: 'standard',
    startsAt: toDateTimeLocal(now),
    endsAt: toDateTimeLocal(end),
    dayMode: 'day',
    city: '',
    isHighlighted: false,
    isActive: true,
    categoryId: null,
    subcategoryId: null,
    price: null,
    offerPrice: null,
    currency: 'COP',
    stock: null,
    hasDelivery: false,
    hasCashback: false,
    cashbackType: 'percentage',
    cashbackValue: null,
    pointsEnabled: false,
    pointsAward: 0,
    pointsMultiplier: 1,
    membershipOnly: false,
    premiumOnly: false,
    firstPurchaseBonus: 0,
    ciervoPayBonusPercent: 0,
    reservationEnabled: false,
    pickupEnabled: true,
    conditions: '',
    paymentMethods: ['CIERVO_PAY', 'CARD', 'CASH'],
    benefitDays: [],
    benefitHours: [],
    latitude: null,
    longitude: null,
    ctaType: 'buy',
    ctaValue: null,
  };
}

export function toDateTimeLocal(value: Date | string | null | undefined): string {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function toIsoFromLocal(value: string): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}
