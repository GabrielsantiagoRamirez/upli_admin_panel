/**
 * Contrato: docs/PAID-CONTENT-AUTO-PUBLISH-API-CONTRACT.md (backend)
 * Campos alineados al contrato de publicación automática por pago y auditoría SuperAdmin.
 */

export type ContentPaymentStatus =
  | 'Pending'
  | 'Succeeded'
  | 'Failed'
  | 'Expired'
  | 'Cancelled'
  | string;

export type ContentResourceStatus =
  | 'Draft'
  | 'PendingPayment'
  | 'Paid'
  | 'Scheduled'
  | 'Active'
  | 'Suspended'
  | 'Rejected'
  | 'PaymentFailed'
  | 'Hidden'
  | string;

export type ContentResourceType =
  | 'AdCampaign'
  | 'Promotion'
  | 'Bonus'
  | 'Product'
  | 'HighlightedContent'
  | string;

export interface PagedResult<T> {
  items?: T[];
  page?: number;
  pageSize?: number;
  total?: number;
  totalPages?: number;
}

export interface PaymentBreakdownLine {
  label?: string;
  amount?: number;
  description?: string;
  [key: string]: unknown;
}

export interface PaymentIntentEvent {
  id?: number | string;
  eventType?: string;
  status?: string;
  message?: string;
  createdAt?: string;
  [key: string]: unknown;
}

export interface AdminPaymentIntentSummary {
  paymentIntentId?: number | string;
  id?: number | string;
  resourceType?: ContentResourceType;
  resourceId?: number | string;
  businessId?: number | string;
  businessName?: string;
  total?: number;
  subtotal?: number;
  tax?: number;
  currency?: string;
  paymentMethod?: string;
  status?: ContentPaymentStatus;
  checkoutUrl?: string;
  createdAt?: string;
  expiresAt?: string;
  confirmedAt?: string;
  paidAt?: string;
  externalReference?: string;
  mercadoPagoId?: string;
  providerPaymentId?: string;
  associatedResourceStatus?: ContentResourceStatus;
  description?: string;
  message?: string;
  breakdown?: PaymentBreakdownLine[];
  events?: PaymentIntentEvent[];
  associatedResource?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface AdminPaymentIntentFilters {
  page?: number;
  pageSize?: number;
  resourceType?: string;
  status?: string;
  businessId?: string | number;
  resourceId?: string | number;
  fromDate?: string;
  toDate?: string;
  [key: string]: string | number | undefined;
}

export interface BusinessContentAuditItem {
  contentType?: ContentResourceType;
  resourceType?: ContentResourceType;
  resourceId?: number | string;
  name?: string;
  title?: string;
  businessId?: number | string;
  businessName?: string;
  ownerId?: number | string;
  ownerName?: string;
  businessStatus?: string;
  resourceStatus?: ContentResourceStatus;
  paymentStatus?: ContentPaymentStatus;
  createdAt?: string;
  autoPublishedAt?: string;
  publishedAt?: string;
  isAutoPublished?: boolean;
  isManuallySuspended?: boolean;
  isManuallyRejected?: boolean;
  suspensionReason?: string;
  rejectionReason?: string;
  moderatedByAdminId?: number | string;
  moderatedByAdminName?: string;
  city?: string;
  country?: string;
  [key: string]: unknown;
}

export interface BusinessContentAuditFilters {
  page?: number;
  pageSize?: number;
  contentType?: string;
  businessId?: string | number;
  businessCiervoId?: string;
  resourceStatus?: string;
  paymentStatus?: string;
  isAutoPublished?: boolean | string;
  fromDate?: string;
  toDate?: string;
  city?: string;
  country?: string;
  [key: string]: string | number | boolean | undefined;
}

export interface AutoPublicationAuditItem {
  resourceType?: ContentResourceType;
  resourceId?: number | string;
  businessId?: number | string;
  businessName?: string;
  paymentIntentId?: number | string;
  paymentStatus?: ContentPaymentStatus;
  amount?: number;
  currency?: string;
  publishedAt?: string;
  paidAt?: string;
  webhookReference?: string;
  publishResult?: string;
  resultMessage?: string;
  auditMessage?: string;
  message?: string;
  [key: string]: unknown;
}

export interface AutoPublicationAuditFilters {
  page?: number;
  pageSize?: number;
  resourceType?: string;
  businessId?: string | number;
  paymentStatus?: string;
  fromDate?: string;
  toDate?: string;
  [key: string]: string | number | undefined;
}

export interface MonetizationTopBusiness {
  businessId?: number | string;
  businessName?: string;
  totalRevenue?: number;
  currency?: string;
  [key: string]: unknown;
}

export interface MonetizationDateSeriesPoint {
  date?: string;
  amount?: number;
  currency?: string;
  resourceType?: string;
  [key: string]: unknown;
}

export interface MonetizationDashboard {
  totalCollected?: number;
  totalPending?: number;
  totalFailed?: number;
  adsRevenue?: number;
  promotionsRevenue?: number;
  bonusesRevenue?: number;
  highlightedRevenue?: number;
  productCommissions?: number;
  productSalesCount?: number;
  productSalesAmount?: number;
  currency?: string;
  topBusinessesByRevenue?: MonetizationTopBusiness[];
  revenueByDate?: MonetizationDateSeriesPoint[];
  [key: string]: unknown;
}

export interface ProductCommissionRow {
  saleId?: number | string;
  productId?: number | string;
  productName?: string;
  businessId?: number | string;
  businessName?: string;
  grossAmount?: number;
  commissionPercentage?: number;
  commissionAmount?: number;
  businessNetAmount?: number;
  currency?: string;
  soldAt?: string;
  saleStatus?: string;
  settlementStatus?: string;
  [key: string]: unknown;
}

export interface ProductSaleRow {
  saleId?: number | string;
  productId?: number | string;
  productName?: string;
  businessId?: number | string;
  businessName?: string;
  grossAmount?: number;
  commissionAmount?: number;
  businessNetAmount?: number;
  currency?: string;
  soldAt?: string;
  saleStatus?: string;
  [key: string]: unknown;
}

export interface ProductCommissionFilters {
  page?: number;
  pageSize?: number;
  businessId?: string | number;
  productId?: string | number;
  fromDate?: string;
  toDate?: string;
  [key: string]: string | number | undefined;
}

export interface AdminProductRow {
  id?: number | string;
  businessId?: number | string;
  businessName?: string;
  businessCiervoId?: string;
  ownerName?: string;
  productCategoryName?: string;
  name?: string;
  title?: string;
  status?: ContentResourceStatus | string;
  approvalStatus?: number | string;
  isVisibleToClient?: boolean;
  isAvailable?: boolean;
  price?: number;
  currency?: string;
  createdAt?: string;
  updatedAt?: string;
  suspensionReason?: string;
  [key: string]: unknown;
}

export interface AdminProductFilters {
  page?: number;
  pageSize?: number;
  businessId?: string | number;
  businessCiervoId?: string;
  q?: string;
  status?: string;
  fromDate?: string;
  toDate?: string;
  [key: string]: string | number | undefined;
}

export interface BusinessFinancialSummary {
  businessId?: number | string;
  businessName?: string;
  totalPaid?: number;
  pendingPayments?: number;
  failedPayments?: number;
  adsPaid?: number;
  promotionsPaid?: number;
  bonusesPaid?: number;
  productsSold?: number;
  productsSoldAmount?: number;
  commissionsGenerated?: number;
  estimatedBusinessNet?: number;
  currency?: string;
  recentPaymentIntents?: AdminPaymentIntentSummary[];
  recentAutoPublications?: AutoPublicationAuditItem[];
  recentProductSales?: ProductSaleRow[];
  [key: string]: unknown;
}

export interface ModerationActionRequest {
  reason?: string;
}
