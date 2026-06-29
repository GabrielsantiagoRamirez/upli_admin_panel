export type MembershipPlanCode = 'free' | 'silver' | 'gold' | 'black' | string;

export interface PlanLimitReached {
  allowed?: boolean;
  code?: string;
  feature?: string;
  current?: number;
  limit?: number;
  requiredPlan?: string;
}

export interface MembershipPlan {
  id?: number | string;
  planId?: number | string;
  code?: MembershipPlanCode;
  name?: string;
  description?: string;
  audience?: 'client' | 'business' | 'enterprise' | string;
  priceUsd?: number;
  baseCurrency?: string;
  billingCurrency?: string;
  countryCode?: string;
  estimatedLocalPrice?: number;
  estimatedLocalCurrency?: string;
  paymentProvider?: string;
  benefits?: string[];
  requiresCustomQuote?: boolean;
  supportsCheckout?: boolean;
  billingPeriod?: string;
  /** legacy — no usar en UI nueva; preferir priceUsd + estimatedLocal* */
  price?: number;
  currency?: string;
  isActive?: boolean;
  limits?: Record<string, number | string | boolean | null>;
  features?: Record<string, boolean | string | number | null> | string[];
}

export interface SubscribeIntentRequest {
  membershipPlanId: number;
  idempotencyKey: string;
}

export interface SubscribeIntentResponse {
  paymentIntentId?: number;
  type?: string;
  status?: string;
  checkoutUrl?: string;
  amount?: number;
  currency?: string;
  membershipPlanId?: number;
  membershipPricing?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface OwnerMembership {
  id?: number | string;
  ownerId?: number | string;
  ownerEmail?: string;
  ownerName?: string;
  businessName?: string;
  planId?: number | string;
  planCode?: MembershipPlanCode;
  planName?: string;
  status?: string;
  startedAt?: string;
  startDate?: string;
  expiresAt?: string | null;
  endDate?: string | null;
  trialEndsAt?: string | null;
  overridePlanCode?: string | null;
  limits?: Record<string, unknown>;
  usage?: Record<string, unknown>;
  features?: Record<string, unknown> | string[];
  history?: MembershipChangeHistory[];
}

export interface MembershipChangeHistory {
  id?: number | string;
  ownerId?: number | string;
  fromPlanCode?: string;
  toPlanCode?: string;
  reason?: string;
  actorEmail?: string;
  createdAt?: string;
}

export interface MembershipCanUse {
  allowed?: boolean;
  code?: string;
  feature?: string;
  current?: number;
  limit?: number;
  requiredPlan?: string;
}

export interface MembershipOverrideRequest {
  planCode?: string;
  reason?: string;
  expiresAt?: string | null;
}

export interface MembershipTrialRequest {
  planCode?: string;
  days?: number;
  reason?: string;
}
