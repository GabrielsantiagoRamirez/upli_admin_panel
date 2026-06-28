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
