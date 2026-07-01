import { MembershipCanUse } from './admin-memberships.models';

export const MEMBERSHIP_REFRESH_EVENT = 'ciervo-membership-refreshed';

/** Recursos para GET .../can-create?resource= */
export const MEMBERSHIP_CREATE_RESOURCES = [
  'businesses',
  'services',
  'products',
  'events',
  'promotions',
  'discounts',
  'ads',
  'bonuses',
  'staff',
  'bookings',
  'coupons',
  'giftcards',
  'rewards',
  'branches',
] as const;

export type MembershipCreateResource = (typeof MEMBERSHIP_CREATE_RESOURCES)[number];

/** Módulos con cobro por publicación (capa B), aunque el plan los incluya. */
export const PAID_PUBLISH_MODULE_KEYS = new Set([
  'ads',
  'module.ads',
  'promotions.featured',
  'promotions.paid',
  'bonuses.paid',
  'bonuses',
]);

export interface MembershipUsageRow {
  key: string;
  label: string;
  current: number;
  limit: number | null;
  remaining: number | null;
  isBlocked: boolean;
  percent: number;
}

export interface MembershipFeatureRow {
  key: string;
  value: unknown;
  kind: 'plan' | 'paid_publish';
  label: string;
}

const FEATURE_LABELS: Record<string, string> = {
  ads: 'Publicidad (Ads)',
  bonuses: 'Bonos de pago',
  bookings: 'Reservas',
  chat: 'Chat',
  coupons: 'Cupones',
  delivery: 'Pedidos / domicilio',
  discounts: 'Descuentos',
  events: 'Eventos',
  giftcards: 'Gift cards',
  nfc: 'Cobro NFC',
  payments: 'Pagos',
  products: 'Productos',
  promotions: 'Promociones',
  rewards: 'Recompensas',
  services: 'Servicios',
  staff: 'Personal',
  branches: 'Sucursales',
  'promotions.featured': 'Promociones destacadas',
  'promotions.paid': 'Promociones pagas',
  'bonuses.paid': 'Bonos de pago',
};

const USAGE_LABELS: Record<string, string> = {
  'businesses.max': 'Negocios',
  'services.active': 'Servicios activos',
  'products.active': 'Productos activos',
  'events.active': 'Eventos activos',
  'promotions.active': 'Promociones activas',
  'discounts.active': 'Descuentos activos',
  'branches.max': 'Sucursales',
  'staff.max': 'Personal',
  'reservations.monthly': 'Reservas del mes',
  'bookings.monthly': 'Reservas del mes',
  'images.max': 'Imágenes',
  'ads.active': 'Campañas activas',
  'giftcards.active': 'Gift cards',
  'rewards.active': 'Recompensas',
  'coupons.active': 'Cupones',
};

export function membershipFeatureLabel(key: string): string {
  const normalized = key.replace(/^module\./, '');
  return FEATURE_LABELS[key] ?? FEATURE_LABELS[normalized] ?? normalized.replace(/[._-]+/g, ' ');
}

export function membershipUsageLabel(key: string): string {
  return USAGE_LABELS[key] ?? key.replace(/[._-]+/g, ' ');
}

export function isPaidPublishFeatureKey(key: string): boolean {
  const normalized = key.toLowerCase();
  return PAID_PUBLISH_MODULE_KEYS.has(normalized)
    || normalized.includes('featured')
    || normalized.endsWith('.paid');
}

export function flattenFeatureMap(features: Record<string, unknown> | string[] | null | undefined): Record<string, unknown> {
  if (!features) return {};
  if (Array.isArray(features)) {
    return Object.fromEntries(features.map(key => [String(key), true]));
  }
  const flat: Record<string, unknown> = {};
  const walk = (node: Record<string, unknown>, prefix = '') => {
    for (const [key, value] of Object.entries(node)) {
      const fullKey = prefix ? `${prefix}.${key}` : key;
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        walk(value as Record<string, unknown>, fullKey);
      } else {
        flat[fullKey] = value;
        flat[key] = value;
      }
    }
  };
  walk(features);
  return flat;
}

export function isFeatureEnabled(features: Record<string, unknown> | string[] | null | undefined, moduleKey: string): boolean {
  const flat = flattenFeatureMap(features);
  const candidates = [
    moduleKey,
    `module.${moduleKey}`,
    `modules.${moduleKey}`,
    `features.${moduleKey}`,
  ];
  for (const key of candidates) {
    const value = flat[key];
    if (value === true || value === 1 || value === 'true' || value === 'enabled') return true;
    if (value === false || value === 0 || value === 'false' || value === 'disabled') return false;
  }
  return Object.keys(flat).length === 0;
}

export function buildFeatureRows(features: Record<string, unknown> | string[] | null | undefined): MembershipFeatureRow[] {
  const flat = flattenFeatureMap(features);
  return Object.entries(flat)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => ({
      key,
      value,
      kind: isPaidPublishFeatureKey(key) ? 'paid_publish' as const : 'plan' as const,
      label: membershipFeatureLabel(key),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

function toNumber(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function usageEntry(
  key: string,
  raw: unknown,
  limits: Record<string, unknown>,
): MembershipUsageRow | null {
  const record = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? raw as Record<string, unknown>
    : {};
  const current = toNumber(record['current'] ?? record['used'] ?? record['count'] ?? raw) ?? 0;
  const limit = toNumber(record['limit'] ?? record['max'] ?? limits[key] ?? limits[`${key}.max`]);
  const remaining = toNumber(record['remaining'] ?? (limit !== null ? Math.max(0, limit - current) : null));
  const isBlocked = record['isBlocked'] === true || record['blocked'] === true
    || (limit !== null && limit >= 0 && current >= limit);
  if (limit === null && current === 0 && !isBlocked && Object.keys(record).length === 0 && raw === undefined) {
    return null;
  }
  const percent = limit && limit > 0 ? Math.min(100, Math.round((current / limit) * 100)) : 0;
  return {
    key,
    label: membershipUsageLabel(key),
    current,
    limit,
    remaining,
    isBlocked,
    percent,
  };
}

export function buildUsageRows(
  usage: Record<string, unknown> | null | undefined,
  limits: Record<string, unknown> | null | undefined,
): MembershipUsageRow[] {
  const usageRecord = usage ?? {};
  const limitsRecord = limits ?? {};
  const resources = usageRecord['resources'];
  if (resources && typeof resources === 'object' && !Array.isArray(resources)) {
    return Object.entries(resources as Record<string, unknown>)
      .map(([key, value]) => usageEntry(key, value, limitsRecord))
      .filter((row): row is MembershipUsageRow => !!row)
      .sort((a, b) => b.percent - a.percent);
  }

  const keys = Array.from(new Set([...Object.keys(usageRecord), ...Object.keys(limitsRecord)]))
    .filter(key => key !== 'resources');
  return keys
    .map(key => usageEntry(key, usageRecord[key], limitsRecord))
    .filter((row): row is MembershipUsageRow => !!row)
    .sort((a, b) => b.percent - a.percent);
}

export function extractCanUse(payload: unknown): MembershipCanUse {
  if (!payload || typeof payload !== 'object') return {};
  const record = payload as Record<string, unknown>;
  const inner = (record['value'] ?? record['data'] ?? record) as Record<string, unknown>;
  return {
    allowed: inner['allowed'] as boolean | undefined,
    code: inner['code'] as string | undefined,
    feature: inner['feature'] as string | undefined,
    current: inner['current'] as number | undefined,
    limit: inner['limit'] as number | undefined,
    requiredPlan: inner['requiredPlan'] as string | undefined,
  };
}

export function canUseFromCache(cache: Record<string, MembershipCanUse>, resource: string, usageRows: MembershipUsageRow[]): boolean {
  const usage = usageRows.find(row => row.key === resource || row.key === `${resource}.active` || row.key === `${resource}.max`);
  if (usage?.isBlocked) return false;
  const cached = cache[resource];
  if (cached && cached.allowed === false) return false;
  if (cached && cached.allowed === true) return true;
  return true;
}
