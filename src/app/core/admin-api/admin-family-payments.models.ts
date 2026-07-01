export interface FamilyPaymentCardRow {
  cardId?: string;
  id?: number;
  guardianUserId?: number;
  tutorUserId?: number;
  brand?: string;
  last4?: string;
  status?: string;
  isFrozen?: boolean;
  holderName?: string;
  createdAt?: string;
  deletedAt?: string | null;
  [key: string]: unknown;
}

export interface FamilyPaymentRow {
  paymentId?: string;
  id?: number;
  kidId?: number;
  childProfileId?: number;
  guardianUserId?: number;
  tutorUserId?: number;
  merchantId?: number;
  businessId?: number;
  merchantName?: string;
  amount?: number;
  currency?: string;
  status?: string;
  fundSource?: string;
  source?: string;
  approvalMode?: string;
  mode?: string;
  city?: string;
  cardId?: string;
  cardLast4?: string;
  createdAt?: string;
  completedAt?: string;
  [key: string]: unknown;
}

export interface FamilyPaymentApprovalRow {
  approvalId?: string;
  id?: number;
  paymentId?: string;
  kidId?: number;
  childProfileId?: number;
  guardianUserId?: number;
  tutorUserId?: number;
  merchantName?: string;
  businessId?: number;
  amount?: number;
  currency?: string;
  status?: string;
  cardLast4?: string;
  createdAt?: string;
  expiresAt?: string;
  approvedAt?: string;
  rejectedAt?: string;
  [key: string]: unknown;
}

export interface FamilyPaymentAuditRow {
  id?: number;
  kidPaymentRequestId?: number;
  paymentId?: string;
  guardianUserId?: number;
  userId?: number;
  childProfileId?: number;
  businessId?: number;
  familyPaymentCardId?: number;
  cardId?: string;
  paymentIntentId?: number;
  eventType?: string;
  action?: string;
  status?: string | number;
  result?: string;
  amount?: number;
  currency?: string;
  fundSource?: string | number;
  ipAddress?: string;
  metadataJson?: string | Record<string, unknown> | null;
  createdAt?: string;
  [key: string]: unknown;
}

export interface FamilyPaymentNotificationRow {
  id?: number;
  kidPaymentRequestId?: number;
  paymentId?: string;
  userId?: number;
  eventType?: string;
  type?: string;
  status?: string;
  payloadJson?: string | Record<string, unknown> | null;
  createdAt?: string;
  [key: string]: unknown;
}

export interface FamilyPaymentTimelineStep {
  key: string;
  label: string;
  status: 'done' | 'pending' | 'skipped' | 'error';
  at?: string;
  detail?: string;
}

export interface FamilyPaymentDetail extends FamilyPaymentRow {
  timeline?: FamilyPaymentTimelineStep[];
  auditLogs?: FamilyPaymentAuditRow[];
  notificationEvents?: FamilyPaymentNotificationRow[];
}

export interface FamilyPaymentStats {
  activeCards?: number;
  deletedCards?: number;
  walletPayments?: number;
  cardPayments?: number;
  totalAmount?: number;
  manualApprovals?: number;
  automaticApprovals?: number;
  rejections?: number;
  currency?: string;
  [key: string]: unknown;
}

export interface FamilyPaymentListFilters {
  page?: number;
  pageSize?: number;
  take?: number;
  status?: string;
  brand?: string;
  guardianUserId?: string | number;
  tutorUserId?: string | number;
  childProfileId?: string | number;
  kidId?: string | number;
  merchantId?: string | number;
  businessId?: string | number;
  paymentId?: string;
  cardId?: string;
  last4?: string;
  fundSource?: string;
  source?: string;
  approvalMode?: string;
  mode?: string;
  city?: string;
  fromDate?: string;
  toDate?: string;
  dateFrom?: string;
  dateTo?: string;
  q?: string;
  since?: string;
  [key: string]: string | number | undefined;
}

export type FamilyPaymentExportFormat = 'csv' | 'xlsx' | 'pdf';

export type FamilyPaymentAdminRole = 'SuperAdmin' | 'Finance' | 'Support' | 'Auditor';

export const FAMILY_PAYMENT_CARD_STATUSES = [
  { value: '', label: 'Todos' },
  { value: 'ACTIVE', label: 'Activa' },
  { value: 'PENDING_VERIFICATION', label: 'Pendiente verificación' },
  { value: 'FROZEN', label: 'Congelada' },
  { value: 'REMOVED', label: 'Eliminada' },
];

export const FAMILY_PAYMENT_STATUSES = [
  { value: '', label: 'Todos' },
  { value: 'REQUESTED', label: 'Solicitado' },
  { value: 'VALIDATED', label: 'Validado' },
  { value: 'PENDING_PARENT', label: 'Pendiente tutor' },
  { value: 'APPROVED', label: 'Aprobado' },
  { value: 'REJECTED', label: 'Rechazado' },
  { value: 'PROCESSING', label: 'Procesando' },
  { value: 'COMPLETED', label: 'Completado' },
  { value: 'DECLINED', label: 'Declinado' },
  { value: 'CANCELLED', label: 'Cancelado' },
  { value: 'EXPIRED', label: 'Expirado' },
];

export const FAMILY_PAYMENT_APPROVAL_STATUSES = [
  { value: '', label: 'Todos' },
  { value: 'Pending', label: 'Pendientes' },
  { value: 'Approved', label: 'Aprobadas' },
  { value: 'Rejected', label: 'Rechazadas' },
  { value: 'Expired', label: 'Expiradas' },
];

export const FAMILY_PAYMENT_BRANDS = [
  { value: '', label: 'Todas' },
  { value: 'VISA', label: 'Visa' },
  { value: 'MASTERCARD', label: 'Mastercard' },
];

export const FAMILY_PAYMENT_SOURCES = [
  { value: '', label: 'Todas' },
  { value: 'KidsWallet', label: 'Wallet Kids' },
  { value: 'ParentCard', label: 'Tarjeta tutor' },
];

export const FAMILY_PAYMENT_MODES = [
  { value: '', label: 'Todos' },
  { value: 'AUTO_APPROVAL', label: 'Automática' },
  { value: 'MANUAL_APPROVAL', label: 'Manual' },
];

export const FAMILY_PAYMENT_REALTIME_EVENTS = [
  'payment.requested',
  'payment.pending_parent',
  'payment.completed',
  'payment.refunded',
] as const;
