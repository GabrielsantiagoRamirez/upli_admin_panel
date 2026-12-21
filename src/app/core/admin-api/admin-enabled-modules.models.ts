/** Contrato P0: GET /api/businesses/{id}/enabled-modules */

export const BUSINESS_MODULE_KEYS = [
  'movie',
  'products',
  'services',
  'events',
  'bookings',
  'delivery',
  'chat',
  'payments',
  'qr',
  'nfc',
  'promotions',
  'discounts',
  'ads',
  'bonuses',
  'coupons',
  'staff',
  'notifications',
  'reports',
  'reviews',
  'insights',
  'branches',
  'giftcards',
  'rewards',
] as const;

export type BusinessModuleKey = (typeof BUSINESS_MODULE_KEYS)[number];

export type BusinessVertical =
  | 'cinema'
  | 'nightlife'
  | 'restaurant'
  | 'hotel'
  | 'retail'
  | 'pharmacy'
  | 'tourism'
  | 'transport'
  | 'health'
  | 'generic';

export interface BusinessModuleAmenities {
  hasDelivery?: boolean;
  requiresReservation?: boolean;
  open24Hours?: boolean;
  acceptsCiervoPayments?: boolean;
}

export interface BusinessModuleDetail {
  key: string;
  enabled: boolean;
  reason?: string | null;
  requiresPlanFeature?: string | null;
  requiresPermissionPrefix?: string | null;
}

export interface BusinessEnabledModules {
  businessId: number | string;
  vertical: BusinessVertical | string;
  verticalLabel?: string;
  categoryId?: number | null;
  categoryCode?: string | null;
  categoryName?: string | null;
  modules: string[];
  moduleDetails?: BusinessModuleDetail[];
  amenities?: BusinessModuleAmenities;
  generatedAt?: string;
}

export interface BusinessSocialLinks {
  instagram?: string | null;
  facebook?: string | null;
  tiktok?: string | null;
  x?: string | null;
  website?: string | null;
}

export interface BusinessDeliveryCoverage {
  radiusKm?: number | null;
  polygon?: unknown;
  minOrderAmount?: number | null;
  estimatedMinutesMin?: number | null;
  estimatedMinutesMax?: number | null;
}

export type BusinessOperationalStatus = 'open' | 'closed' | 'paused';

export const ACCEPTED_PAYMENT_METHOD_OPTIONS = [
  { value: 'wallet', label: 'Wallet CIERVO' },
  { value: 'qr', label: 'QR' },
  { value: 'nfc', label: 'NFC' },
  { value: 'mercadopago', label: 'Mercado Pago' },
  { value: 'transfer', label: 'Transferencia' },
  { value: 'card', label: 'Tarjeta' },
  { value: 'pin_ciervo', label: 'PIN CIERVO' },
  { value: 'pay_for_me', label: 'Paga por mí' },
  { value: 'family_payment', label: 'Pago familiar' },
] as const;

export interface BusinessStaffRoleTemplate {
  roleId: number;
  code: string;
  name?: string;
  label?: string;
  defaultPermissions?: string[];
  permissions?: string[];
  description?: string;
  [key: string]: unknown;
}

export function normalizeEnabledModules(raw: unknown): BusinessEnabledModules | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const businessId = data['businessId'];
  if (businessId === undefined || businessId === null || businessId === '') return null;
  const modules = Array.isArray(data['modules'])
    ? data['modules'].map(item => String(item).trim().toLowerCase()).filter(Boolean)
    : [];
  const details = Array.isArray(data['moduleDetails'])
    ? (data['moduleDetails'] as BusinessModuleDetail[])
    : [];
  const amenitiesRaw = data['amenities'] && typeof data['amenities'] === 'object'
    ? data['amenities'] as Record<string, unknown>
    : {};
  return {
    businessId: businessId as number | string,
    vertical: String(data['vertical'] ?? 'generic') as BusinessVertical,
    verticalLabel: data['verticalLabel'] != null ? String(data['verticalLabel']) : undefined,
    categoryId: data['categoryId'] == null || data['categoryId'] === '' ? null : Number(data['categoryId']),
    categoryCode: data['categoryCode'] != null ? String(data['categoryCode']) : null,
    categoryName: data['categoryName'] != null ? String(data['categoryName']) : null,
    modules,
    moduleDetails: details,
    amenities: {
      hasDelivery: amenitiesRaw['hasDelivery'] === true,
      requiresReservation: amenitiesRaw['requiresReservation'] === true,
      open24Hours: amenitiesRaw['open24Hours'] === true,
      acceptsCiervoPayments: amenitiesRaw['acceptsCiervoPayments'] !== false,
    },
    generatedAt: data['generatedAt'] != null ? String(data['generatedAt']) : undefined,
  };
}

export function isModuleEnabled(
  modules: BusinessEnabledModules | null | undefined,
  moduleKey: string | null | undefined,
): boolean {
  if (!moduleKey) return true;
  if (!modules) return true; // sin payload API aún: no filtrar
  const key = moduleKey.trim().toLowerCase();
  if (modules.modules.includes(key)) return true;
  const detail = modules.moduleDetails?.find(item => String(item.key).toLowerCase() === key);
  return detail?.enabled === true;
}
