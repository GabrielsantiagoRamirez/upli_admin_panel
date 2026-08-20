/**
 * Perfil operativo del comercio para decidir qué módulos mostrar en el panel del dueño/staff.
 * No sustituye membresía ni permisos: solo evita saturar la UI con módulos irrelevantes al vertical.
 */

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

/** Claves de módulo alineadas con featureKey del menú y/o rutas operativas. */
export type BusinessModuleKey =
  | 'movie'
  | 'products'
  | 'services'
  | 'events'
  | 'bookings'
  | 'delivery'
  | 'chat'
  | 'payments'
  | 'qr'
  | 'nfc'
  | 'promotions'
  | 'discounts'
  | 'ads'
  | 'bonuses'
  | 'coupons'
  | 'staff'
  | 'notifications'
  | 'reports'
  | 'reviews'
  | 'insights'
  | 'branches'
  | 'giftcards'
  | 'rewards';

export interface BusinessOperationalProfile {
  businessId: string;
  name?: string;
  categoryId?: number | null;
  categoryCode?: string | null;
  categoryName?: string | null;
  hasDelivery?: boolean;
  requiresReservation?: boolean;
  open24Hours?: boolean;
  acceptsCiervoPayments?: boolean;
}

export interface BusinessModuleDecision {
  vertical: BusinessVertical;
  modules: Set<BusinessModuleKey>;
  reason: string;
}

const CINEMA_CODES = ['cine', 'cines', 'cinema', 'cinemas', 'movie', 'movies', 'teatro', 'teatros'];
const NIGHTLIFE_CODES = [
  'bar', 'bares', 'pub', 'pubs', 'discoteca', 'discotecas', 'nightclub', 'club', 'clubs',
  'licoreria', 'licorerias', 'beer', 'cerveceria', 'cervecerias',
];
const RESTAURANT_CODES = [
  'restaurante', 'restaurantes', 'restaurant', 'cafe', 'cafeteria', 'cafeterias',
  'comida', 'food', 'panaderia', 'panaderias', 'heladeria', 'heladerias',
];
const HOTEL_CODES = ['hotel', 'hoteles', 'hostal', 'hostales', 'hospedaje', 'motel', 'moteles'];
const PHARMACY_CODES = ['farmacia', 'farmacias', 'drogueria', 'droguerias'];
const RETAIL_CODES = [
  'tienda', 'tiendas', 'retail', 'supermercado', 'supermercados', 'minimercado',
  'boutique', 'comercio', 'store',
];
const TOURISM_CODES = ['turismo', 'tour', 'tours', 'agencia', 'agencias', 'experiencia', 'experiencias'];
const TRANSPORT_CODES = ['transporte', 'transport', 'taxi', 'parking', 'estacionamiento', 'move'];
const HEALTH_CODES = ['hospital', 'hospitales', 'clinica', 'clinicas', 'salud', 'spa', 'gimnasio', 'gimnasios'];

const ALWAYS_ON: BusinessModuleKey[] = [
  'payments',
  'qr',
  'nfc',
  'staff',
  'notifications',
  'reports',
  'reviews',
  'insights',
  'chat',
];

const BY_VERTICAL: Record<BusinessVertical, BusinessModuleKey[]> = {
  cinema: ['movie', 'products', 'promotions', 'discounts', 'events', 'ads', 'bonuses', 'coupons'],
  nightlife: ['products', 'services', 'events', 'promotions', 'discounts', 'ads', 'bonuses', 'coupons', 'bookings'],
  restaurant: ['products', 'services', 'bookings', 'delivery', 'promotions', 'discounts', 'events', 'ads', 'bonuses', 'coupons'],
  hotel: ['services', 'bookings', 'events', 'promotions', 'discounts', 'ads', 'bonuses', 'products', 'coupons'],
  retail: ['products', 'delivery', 'promotions', 'discounts', 'ads', 'bonuses', 'coupons', 'giftcards', 'rewards'],
  pharmacy: ['products', 'delivery', 'promotions', 'discounts', 'coupons'],
  tourism: ['services', 'events', 'bookings', 'promotions', 'discounts', 'ads', 'bonuses'],
  transport: ['services', 'delivery', 'promotions', 'qr'],
  health: ['services', 'bookings', 'promotions', 'discounts'],
  generic: [
    'products', 'services', 'events', 'bookings', 'delivery',
    'promotions', 'discounts', 'ads', 'bonuses', 'coupons', 'giftcards', 'rewards', 'branches',
  ],
};

/** Mapea un ítem de menú a la clave de módulo vertical (si aplica). */
export function menuItemModuleKey(item: {
  featureKey?: string;
  section?: string;
  path?: string;
  label?: string;
}): BusinessModuleKey | null {
  const feature = String(item.featureKey ?? '').toLowerCase();
  const section = String(item.section ?? '').toLowerCase();
  const path = String(item.path ?? '').toLowerCase();
  const label = String(item.label ?? '').toLowerCase();

  if (section.includes('movie') || path.includes('/movie/') || label.includes('película') || label.includes('pelicula') || label.includes('cine')) {
    return 'movie';
  }
  if (feature === 'delivery' || path.includes('/delivery') || label === 'pedidos') return 'delivery';
  if (feature === 'bookings' || path.includes('/bookings')) return 'bookings';
  if (feature === 'products' || path.includes('/products')) return 'products';
  if (feature === 'services' || path.includes('/services')) return 'services';
  if (feature === 'events' || path.includes('/events')) return 'events';
  if (feature === 'chat' || path.includes('/chat')) return 'chat';
  if (path.includes('nfc-charge') || label.includes('nfc')) return 'nfc';
  if (feature === 'payments' || path.includes('/payments')) return 'payments';
  if (feature === 'qr' || path.includes('qr-')) return 'qr';
  if (feature === 'promotions' || path.includes('/promotions') || path.includes('/marketplace')) return 'promotions';
  if (feature === 'discounts' || path.includes('/discounts')) return 'discounts';
  if (feature === 'ads' || path.includes('/ads')) return 'ads';
  if (feature === 'bonuses' || path.includes('/bonuses')) return 'bonuses';
  if (feature === 'coupons' || path.includes('non-financial') || label.includes('no financiero')) return 'coupons';
  if (feature === 'staff' || path.includes('/staff')) return 'staff';
  if (feature === 'notifications' || path.includes('/notifications')) return 'notifications';
  if (path.includes('/reports')) return 'reports';
  if (path.includes('/reviews')) return 'reviews';
  if (path.includes('/insights')) return 'insights';
  if (feature === 'branches' || (path.includes('/branches') && !path.includes('/enterprise'))) return 'branches';
  if (path.includes('/orders-unified')) return 'delivery';
  if (path.includes('/wallet')) return 'payments';
  if (path.includes('/loyalty')) return 'rewards';
  if (path.includes('/customers')) return 'chat';
  if (path.includes('/enterprise')) return null;
  if (feature === 'giftcards') return 'giftcards';
  if (feature === 'rewards') return 'rewards';
  if (feature) return feature as BusinessModuleKey;
  return null;
}

export function resolveBusinessVertical(profile: Pick<BusinessOperationalProfile, 'categoryCode' | 'categoryName'>): BusinessVertical {
  const haystack = normalize(`${profile.categoryCode ?? ''} ${profile.categoryName ?? ''}`);
  if (!haystack) return 'generic';
  if (matchesAny(haystack, CINEMA_CODES)) return 'cinema';
  if (matchesAny(haystack, NIGHTLIFE_CODES)) return 'nightlife';
  if (matchesAny(haystack, RESTAURANT_CODES)) return 'restaurant';
  if (matchesAny(haystack, HOTEL_CODES)) return 'hotel';
  if (matchesAny(haystack, PHARMACY_CODES)) return 'pharmacy';
  if (matchesAny(haystack, RETAIL_CODES)) return 'retail';
  if (matchesAny(haystack, TOURISM_CODES)) return 'tourism';
  if (matchesAny(haystack, TRANSPORT_CODES)) return 'transport';
  if (matchesAny(haystack, HEALTH_CODES)) return 'health';
  return 'generic';
}

export function resolveBusinessModules(profile: BusinessOperationalProfile | null | undefined): BusinessModuleDecision {
  if (!profile?.businessId) {
    return {
      vertical: 'generic',
      modules: new Set(ALWAYS_ON),
      reason: 'Sin negocio activo: solo módulos base.',
    };
  }

  const vertical = resolveBusinessVertical(profile);
  const modules = new Set<BusinessModuleKey>([...ALWAYS_ON, ...BY_VERTICAL[vertical]]);

  // Amenities del backend afinan el pack (no lo expanden a todo el catálogo).
  if (profile.hasDelivery === true) modules.add('delivery');
  if (profile.hasDelivery === false) modules.delete('delivery');

  if (profile.requiresReservation === true) modules.add('bookings');
  if (profile.requiresReservation === false && (vertical === 'nightlife' || vertical === 'retail' || vertical === 'pharmacy')) {
    modules.delete('bookings');
  }

  if (profile.acceptsCiervoPayments === false) {
    // Siguen visibles para configuración, pero el pack no fuerza NFC/cobros extra.
  }

  if (vertical === 'cinema') {
    modules.add('movie');
    // Un cine no necesita el CRUD de delivery típico de restaurante salvo que lo declare.
    if (profile.hasDelivery !== true) modules.delete('delivery');
  } else {
    modules.delete('movie');
  }

  return {
    vertical,
    modules,
    reason: `Vertical ${vertical} + amenities delivery=${String(profile.hasDelivery)} reserva=${String(profile.requiresReservation)}`,
  };
}

export function isModuleAllowedForBusiness(
  moduleKey: BusinessModuleKey | null,
  profile: BusinessOperationalProfile | null | undefined,
): boolean {
  if (!moduleKey) return true;
  return resolveBusinessModules(profile).modules.has(moduleKey);
}

export function businessProfileFromRecord(
  businessId: string | number,
  business: Record<string, unknown>,
  category?: { code?: string; name?: string } | null,
): BusinessOperationalProfile {
  const categoryId = toNullableNumber(business['category'] ?? business['categoryId']);
  return {
    businessId: String(businessId),
    name: String(business['name'] ?? ''),
    categoryId,
    categoryCode: category?.code ?? stringOrNull(business['categoryCode'] ?? business['category_code']),
    categoryName: category?.name ?? stringOrNull(business['categoryName'] ?? business['category_name']),
    hasDelivery: toBoolean(business['hasDelivery'] ?? business['HAS_DELIVERY']),
    requiresReservation: toBoolean(business['requiresReservation'] ?? business['REQUIRES_RESERVATION']),
    open24Hours: toBoolean(business['open24Hours'] ?? business['OPEN_24_HOURS']),
    acceptsCiervoPayments: toBoolean(business['acceptsCiervoPayments'] ?? business['ACCEPTS_CIERVO_PAYMENTS'], true),
  };
}

function matchesAny(haystack: string, codes: string[]): boolean {
  return codes.some(code => {
    const token = normalize(code);
    return haystack === token || haystack.includes(` ${token} `) || haystack.startsWith(`${token} `) || haystack.endsWith(` ${token}`);
  });
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function stringOrNull(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text ? text : null;
}

function toNullableNumber(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function toBoolean(value: unknown, fallback = false): boolean {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value === 'boolean') return value;
  const raw = String(value).trim().toLowerCase();
  if (['1', 'true', 'yes', 'si', 'sí'].includes(raw)) return true;
  if (['0', 'false', 'no'].includes(raw)) return false;
  return fallback;
}
