import { PagedResponse } from './api-response.models';

export type LoyaltyCountryCode = 'CO' | 'CL' | '';

export interface LoyaltyMoney {
  amount?: number;
  currency?: string;
}

export interface LoyaltyAccess {
  role?: string;
  branchIds?: number[];
  permissions?: string[];
  actions?: string[];
}

export interface LoyaltyCampaign {
  id?: number;
  name?: string;
  status?: string;
  benefitType?: string;
  benefitValue?: number;
  budget?: number;
  budgetUsed?: number;
  version?: number;
  editWindowOpen?: boolean;
  fundedBy?: string;
  appliesTo?: string[];
  businessIds?: number[];
  countryCode?: string;
  startsAt?: string;
  endsAt?: string;
  previewTitle?: string;
  [key: string]: unknown;
}

export interface LoyaltyMission {
  id?: number;
  name?: string;
  description?: string;
  kind?: string;
  target?: number;
  period?: string;
  rewardBucket?: string;
  rewardAmount?: number;
  countryCode?: string | null;
  startsAt?: string;
  endsAt?: string;
  isActive?: boolean;
  [key: string]: unknown;
}

export interface LoyaltyAuditEntry {
  id?: number;
  action?: string;
  entityType?: string;
  entityId?: number;
  businessId?: number;
  userId?: number;
  before?: unknown;
  after?: unknown;
  createdAt?: string;
  [key: string]: unknown;
}

export interface LoyaltyDashboard {
  enrolledCustomers?: number;
  cashbackGrantedToday?: LoyaltyMoney;
  cashbackRedeemed?: LoyaltyMoney;
  pointsGranted?: number;
  pointsRedeemed?: number;
  loyaltySales?: LoyaltyMoney;
  newCustomers?: number;
  returningCustomers?: number;
  averageTicket?: LoyaltyMoney;
  programRoi?: number;
  pointsExpiringSoon?: number;
  cashbackExpiringSoon?: LoyaltyMoney;
  [key: string]: unknown;
}

export interface LoyaltyCustomer {
  id?: number;
  userId?: number;
  displayName?: string;
  tier?: string;
  status?: string;
  pointsBalance?: number;
  cashbackBalance?: LoyaltyMoney;
  [key: string]: unknown;
}

export interface LoyaltyCheckoutQuote {
  customer?: LoyaltyCustomer;
  usableCashback?: LoyaltyMoney;
  cashbackToEarn?: LoyaltyMoney;
  amountDue?: LoyaltyMoney;
  rejectMessage?: string;
  confirmTokenRequired?: boolean;
  [key: string]: unknown;
}

export type LoyaltyPaged<T> = PagedResponse<T>;

export const LOYALTY_COUNTRY_OPTIONS: Array<{ value: LoyaltyCountryCode; label: string }> = [
  { value: '', label: 'Todos' },
  { value: 'CO', label: 'Colombia (COP)' },
  { value: 'CL', label: 'Chile (CLP)' },
];

export const PLATFORM_CAMPAIGN_APPLIES = [
  { value: 'affiliated_businesses', label: 'Comercios CIERVO' },
  { value: 'ubitt_trips', label: 'Viajes Ubitt' },
];

export const CAMPAIGN_STATUS_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: 'draft', label: 'Borrador' },
  { value: 'scheduled', label: 'Programada' },
  { value: 'published', label: 'Publicada' },
  { value: 'paused', label: 'Pausada' },
  { value: 'expired', label: 'Expirada' },
  { value: 'ended', label: 'Finalizada' },
];

export function emptyPlatformCampaign(appliesTo: string): Record<string, unknown> {
  return {
    name: '',
    benefitType: 'cashback_percent',
    benefitValue: 5,
    countryCode: 'CO',
    appliesTo: [appliesTo],
    businessIds: [],
    timeZone: 'America/Bogota',
    startsAt: '',
    endsAt: '',
    daysOfWeek: [1, 2, 3, 4, 5, 6, 0],
    startTime: '00:00',
    endTime: '23:59',
    scope: 'whole_chain',
    branchIds: [],
    paymentMethodMode: 'all_enabled',
    paymentMethodCodes: [],
    channels: ['in_store', 'online', 'delivery'],
    stacking: 'stack',
    budget: 0,
    reason: '',
  };
}

export function emptyBusinessCampaign(): Record<string, unknown> {
  return {
    name: '',
    benefitType: 'cashback_percent',
    benefitValue: 5,
    timeZone: 'America/Bogota',
    startsAt: '',
    endsAt: '',
    daysOfWeek: [1, 2, 3, 4, 5, 6, 0],
    startTime: '00:00',
    endTime: '23:59',
    scope: 'whole_chain',
    branchIds: [],
    paymentMethodMode: 'all_enabled',
    paymentMethodCodes: [],
    channels: ['in_store'],
    stacking: 'stack',
    budget: 0,
    reason: '',
  };
}
