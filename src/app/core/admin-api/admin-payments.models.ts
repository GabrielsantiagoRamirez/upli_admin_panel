/** Contrato: docs/PAYMENTS-API-CONTRACT.md */

export type PaymentIntentStatus =
  | 'pending'
  | 'processing'
  | 'approved'
  | 'rejected'
  | 'cancelled'
  | 'expired'
  | string;

export type PaymentIntentType =
  | 'wallet_recharge'
  | 'membership_subscription'
  | 'delivery_order'
  | 'booking'
  | 'event_ticket'
  | string;

export interface MembershipPricingMetadata {
  membershipPlanId?: number;
  planCode?: string;
  priceUsd?: number;
  baseCurrency?: string;
  billingCurrency?: string;
  countryCode?: string;
  localChargeCurrency?: string;
  localChargeAmount?: number;
  exchangeRateUsed?: number;
  exchangeRateSource?: string;
  exchangeRateDate?: string;
  paymentProvider?: string;
}

export interface PaymentIntent {
  paymentIntentId?: number;
  id?: number;
  type?: PaymentIntentType;
  userId?: number;
  businessId?: number;
  amount?: number;
  currency?: string;
  status?: PaymentIntentStatus;
  providerPreferenceId?: string;
  providerPaymentId?: string;
  checkoutUrl?: string;
  externalReference?: string;
  membershipPricing?: MembershipPricingMetadata;
  membershipPlanId?: number;
  paidAt?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface PaymentIntentPaged {
  items?: PaymentIntent[];
  page?: number;
  pageSize?: number;
  total?: number;
  totalPages?: number;
}

export interface PaymentSummary {
  totalPaid?: number;
  totalRefunded?: number;
  totalCommission?: number;
  commission?: number;
  netToBusiness?: number;
  netAmount?: number;
  countByStatus?: Record<string, number>;
  countByType?: Record<string, number>;
  [key: string]: unknown;
}

export interface PaymentWebhookEvent {
  id?: number | string;
  eventId?: number | string;
  provider?: string;
  providerPaymentId?: string;
  externalReference?: string;
  status?: string;
  processed?: boolean;
  errorMessage?: string;
  createdAt?: string;
  processedAt?: string;
  [key: string]: unknown;
}

export interface ExchangeRateRow {
  baseCurrency?: string;
  targetCurrency?: string;
  exchangeRate?: number;
  source?: string;
  retrievedAt?: string;
  updatedAt?: string;
}

export interface ExchangeRatesResponse {
  baseCurrency?: string;
  cacheMinutes?: number;
  apiUrl?: string;
  supportedCountryCodes?: string[];
  rates?: ExchangeRateRow[];
  refreshedFromProvider?: boolean;
  source?: string;
  retrievedAt?: string;
  message?: string;
}

export interface PaymentConfig {
  provider?: string;
  enabled?: boolean;
  isSandbox?: boolean;
  publicKey?: string;
  currency?: string;
  successUrl?: string;
  failureUrl?: string;
  pendingUrl?: string;
}

export interface SubscribeIntentRequest {
  membershipPlanId: number;
  idempotencyKey: string;
}

export interface AdminWalletCard {
  id: number;
  userId?: number;
  balance?: number;
  heldBalance?: number;
  availableBalance?: number;
  currency?: string;
  isPrimary?: boolean;
  displayName?: string;
  statusId?: number;
  [key: string]: unknown;
}

export interface PayWithPinRequest {
  businessId: number;
  pin: string;
  amount: number;
  terminal?: string;
  idempotencyKey: string;
}

export interface VerifyPinRequest {
  businessId: number;
  pin: string;
  amount: number;
}

export interface PinPaymentResponse {
  pin?: string;
  receipt?: Record<string, unknown>;
  pointsAwarded?: number;
  [key: string]: unknown;
}

export interface NfcValidateRequest {
  businessId: number;
  token: string;
}

export interface NfcValidateResponse {
  valid?: boolean;
  reason?: string;
  sessionId?: string | null;
  amount?: number | null;
  currency?: string | null;
  expiresAt?: string | null;
}

export interface NfcChargeRequest {
  idempotencyKey: string;
  businessId: number;
  token?: string;
  physicalCardUid?: string;
  amount: number;
  currency: string;
  terminal?: string;
  deviceInfo?: string;
}

export interface NfcChargeResponse {
  paymentId?: number | string;
  receipt?: Record<string, unknown>;
  amount?: number;
  currency?: string;
  deliveryOrderStatus?: string;
  [key: string]: unknown;
}

export interface PaymentListFilters {
  page?: number;
  pageSize?: number;
  status?: string;
  type?: string;
  userId?: number | string;
  businessId?: number | string;
  providerPaymentId?: string;
  fromDate?: string;
  toDate?: string;
  dateFrom?: string;
  dateTo?: string;
  [key: string]: string | number | undefined;
}
