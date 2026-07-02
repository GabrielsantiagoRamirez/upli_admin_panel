export interface PagedResult<T> {
  items?: T[];
  page?: number;
  pageSize?: number;
  total?: number;
  totalPages?: number;
}

export interface FinancialAuditLog {
  id?: number;
  eventType?: string;
  actorUserId?: number | null;
  sourceUserId?: number | null;
  targetUserId?: number | null;
  businessId?: number | null;
  walletCardId?: number | null;
  paymentIntentId?: number | null;
  paymentTransactionId?: number | null;
  walletTransactionId?: number | null;
  paymentRequestId?: number | null;
  paymentReceiptId?: number | null;
  deliveryOrderId?: number | null;
  conversationId?: number | string | null;
  amount?: number;
  grossAmount?: number;
  commissionAmount?: number;
  tipAmount?: number;
  netAmount?: number;
  currency?: string;
  status?: string;
  reference?: string;
  idempotencyKey?: string;
  metadataJson?: string | Record<string, unknown> | null;
  createdAt?: string;
  [key: string]: unknown;
}

export interface FinancialAuditFilters {
  page?: number;
  pageSize?: number;
  eventType?: string;
  userId?: number | string;
  businessId?: number | string;
  paymentIntentId?: number | string;
  reference?: string;
  fromDate?: string;
  toDate?: string;
  dateFrom?: string;
  dateTo?: string;
  [key: string]: string | number | undefined;
}

export interface PaymentReceiptRow {
  id?: number;
  receiptNumber?: string;
  userId?: number;
  counterpartyUserId?: number | null;
  businessId?: number | null;
  recipientUserId?: number | null;
  paymentIntentId?: number | null;
  paymentTransactionId?: number | null;
  walletTransactionId?: number | null;
  receiptType?: number;
  amount?: number;
  currency?: string;
  description?: string;
  status?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface FinancialHistoryItem {
  source?: string;
  sourceId?: number;
  walletCardId?: number;
  paymentIntentId?: number | null;
  paymentTransactionId?: number | null;
  paymentRequestId?: number | null;
  receiptId?: number | null;
  type?: string;
  direction?: string;
  amount?: number;
  currency?: string;
  status?: string;
  balanceBefore?: number;
  balanceAfter?: number;
  description?: string;
  referenceType?: string;
  referenceId?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface FinancialHistoryFilters {
  page?: number;
  pageSize?: number;
  userId?: number | string;
  ciervoId?: string;
  q?: string;
  businessId?: number | string;
  type?: string;
  status?: string;
  reference?: string;
  dateFrom?: string;
  dateTo?: string;
  [key: string]: string | number | undefined;
}

export interface DeliveryCountryConfig {
  id?: number;
  countryCode?: string;
  currencyCode?: string;
  baseFee?: number;
  includedKm?: number;
  pricePerKm?: number;
  platformCommissionPercent?: number;
  maxSearchRadiusKm?: number;
  courierAcceptanceTimeoutMinutes?: number;
  peakHourMultiplier?: number;
  rainMultiplier?: number;
  holidayMultiplier?: number;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string | null;
}

export interface ChatButtonDefinition {
  buttonKey?: string;
  label?: string;
  module?: string;
  availability?: string;
  productionStatus?: string;
  showOnMobile?: boolean;
  showOnAdmin?: boolean;
  endpoint?: string;
  httpMethod?: string;
  notes?: string | null;
  disabledMessage?: string | null;
}

export interface PaymentTransactionRow {
  id?: number;
  paymentIntentId?: number;
  userId?: number;
  businessId?: number | null;
  user?: Record<string, unknown>;
  business?: Record<string, unknown>;
  userName?: string;
  userCiervoId?: string;
  businessName?: string;
  businessCiervoId?: string;
  status?: number | string;
  providerCode?: number;
  providerTransactionId?: string;
  externalReference?: string;
  amount?: number;
  currency?: string;
  errorCode?: string | null;
  errorMessage?: string | null;
  paidAt?: string | null;
  cancelledAt?: string | null;
  createdAt?: string;
  [key: string]: unknown;
}

export interface WalletTransactionRow {
  id?: number;
  walletCardId?: number;
  userId?: number;
  type?: number;
  typeName?: string;
  direction?: number;
  directionName?: string;
  amount?: number;
  balanceBefore?: number;
  balanceAfter?: number;
  currency?: string;
  statusId?: number;
  paymentIntentId?: number | null;
  paymentTransactionId?: number | null;
  idempotencyKey?: string;
  referenceType?: string;
  createdAt?: string;
}

export interface AdminPaymentRequestRow {
  id?: number;
  requesterUserId?: number;
  payerUserId?: number;
  targetUserId?: number | null;
  businessId?: number | null;
  amount?: number;
  currency?: string;
  description?: string | null;
  purpose?: string;
  status?: number;
  statusName?: string;
  paymentIntentId?: number | null;
  paymentReceiptId?: number | null;
  chatConversationId?: number | null;
  idempotencyKey?: string;
  expiresAt?: string | null;
  paidAt?: string | null;
  rejectedAt?: string | null;
  createdAt?: string;
  [key: string]: unknown;
}

export interface AdminPaymentApprovalRow {
  id?: number;
  guardianUserId?: number;
  childProfileId?: number | null;
  requesterUserId?: number;
  businessId?: number | null;
  targetUserId?: number | null;
  amount?: number;
  currency?: string;
  description?: string | null;
  purpose?: string;
  status?: number;
  statusName?: string;
  paymentIntentId?: number | null;
  walletTransactionId?: number | null;
  paymentReceiptId?: number | null;
  chatConversationId?: number | null;
  scheduledAt?: string | null;
  authorizedAt?: string | null;
  rejectedAt?: string | null;
  rejectedReason?: string | null;
  paidAt?: string | null;
  failedAt?: string | null;
  createdAt?: string;
  [key: string]: unknown;
}

export interface AdminListFilters {
  page?: number;
  pageSize?: number;
  status?: string;
  userId?: number | string;
  businessId?: number | string;
  [key: string]: string | number | undefined;
}

export const FINANCIAL_EVENT_TYPES = [
  { value: '', label: 'Todos' },
  { value: 'wallet_transfer', label: 'Transferencia wallet' },
  { value: 'ciervo_nfc_charged', label: 'Cobro NFC CIERVO' },
  { value: 'wallet_recharge_succeeded', label: 'Recarga wallet' },
  { value: 'wallet_recharge', label: 'Recarga wallet (alt)' },
  { value: 'pay_for_me', label: 'Paga por mí' },
  { value: 'payment_approval_created', label: 'Aprobación creada' },
  { value: 'payment_approval_approved', label: 'Aprobación aprobada' },
  { value: 'payment_approval_rejected', label: 'Aprobación rechazada' },
  { value: 'chat_gift_sent', label: 'Regalo chat' },
  { value: 'payment_request_expired', label: 'Solicitud expirada' },
  { value: 'delivery_payment_wallet_succeeded', label: 'Pago delivery wallet' },
  { value: 'delivery_payment', label: 'Pago delivery' },
  { value: 'delivery_split_executed', label: 'Split delivery' },
  { value: 'delivery_split', label: 'Split delivery (alt)' },
  { value: 'tip_added', label: 'Propina' },
  { value: 'platform_commission', label: 'Comisión plataforma' },
  { value: 'chat_payment', label: 'Pago chat' },
  { value: 'qr_payment', label: 'Pago QR comercio' },
  { value: 'wallet_qr_payment_succeeded', label: 'QR wallet OK' },
  { value: 'kids_nfc', label: 'NFC Kids' },
  { value: 'kids_pay_for_me', label: 'Kids pay-for-me' },
  { value: 'vakupli_settlement', label: 'Liquidación Vakuply' },
  { value: 'vakupli_contribution_paid', label: 'Contribución Vakuply' },
  { value: 'payment_request_pay_for_me', label: 'Pay-for-me (audit)' },
  { value: 'chat_pay_business', label: 'Chat pago comercio' },
  { value: 'chat_pay_p2p', label: 'Chat P2P' },
  { value: 'wallet_recharge_by_ciervo_id', label: 'Recarga ID Ciervo' },
];

export const PAYMENT_REQUEST_STATUSES = [
  { value: '', label: 'Todos' },
  { value: 'Pending', label: 'Pendiente' },
  { value: 'Approved', label: 'Aprobada' },
  { value: 'Paid', label: 'Pagada' },
  { value: 'Rejected', label: 'Rechazada' },
  { value: 'Cancelled', label: 'Cancelada' },
  { value: 'Failed', label: 'Fallida' },
  { value: 'Expired', label: 'Expirada' },
];

export const CHAT_BUTTON_MATRIX_KEYS = [
  'pay', 'gift', 'pay_for_me', 'approval', 'recharge_id', 'delivery', 'wallet',
  'memberships', 'qr', 'transport', 'tourism', 'trips', 'calls', 'enterprise',
];

export function chatButtonProductionState(button: ChatButtonDefinition): 'active' | 'disabled-message' | 'inactive' {
  const state = String(button.productionStatus ?? button.availability ?? '').trim();
  if (state === 'ProductionReady' || state === 'Ready') return 'active';
  if (state === 'DisabledWithMessage') return 'disabled-message';
  return 'inactive';
}
