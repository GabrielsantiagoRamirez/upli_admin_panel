export interface SecureShipmentListFilters {
  take?: number;
  status?: number | string;
  businessId?: number | string;
}

export interface SecureShipmentSummary {
  id: number;
  publicId: string;
  senderUserId: number;
  receiverUserId?: number | null;
  businessId?: number | null;
  status: number;
  statusName: string;
  receiverName?: string | null;
  receiverPhone?: string | null;
  receiverCiervoId?: string | null;
  originAddress: string;
  destinationAddress: string;
  country?: string | null;
  city?: string | null;
  shipmentType?: string | null;
  logisticsCompany?: string | null;
  trackingNumber?: string | null;
  productValue: number;
  shippingValue: number;
  insuranceValue: number;
  taxValue: number;
  commissionValue: number;
  totalAmount: number;
  currency: string;
  estimatedDeliveryDate?: string | null;
  observations?: string | null;
  paymentIntentId?: number | null;
  paymentReceiptId?: number | null;
  hasActiveHold: boolean;
  hasActiveDispute: boolean;
  pinsGenerated: boolean;
  senderPinValidated: boolean;
  receiverPinValidated: boolean;
  createdAt: string;
  updatedAt?: string | null;
  expiresAt?: string | null;
  completedAt?: string | null;
}

export interface SecureShipmentHold {
  id: number;
  secureShipmentId: number;
  walletHoldId: number;
  walletCardId: number;
  amount: number;
  currency: string;
  status: number;
  statusName: string;
  createdAt: string;
  releasedAt?: string | null;
  capturedAt?: string | null;
}

export interface SecureShipmentPayment {
  secureShipmentId: number;
  paymentIntentId?: number | null;
  paymentTransactionId?: number | null;
  paymentReceiptId?: number | null;
  buyerDebitedAmount: number;
  sellerCreditedAmount: number;
  commissionAmount: number;
  taxAmount: number;
  currency: string;
  status: number;
  statusName: string;
}

export interface SecureShipmentEvidence {
  id: number;
  evidenceType: number;
  evidenceTypeName: string;
  uploadedByUserId: number;
  storagePath?: string | null;
  publicUrl?: string | null;
  metadataJson?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  createdAt: string;
}

export interface SecureShipmentDispute {
  id: number;
  secureShipmentId: number;
  openedByUserId: number;
  reason: string;
  status: number;
  statusName: string;
  resolutionNotes?: string | null;
  refundAmount?: number | null;
  createdAt: string;
  resolvedAt?: string | null;
  publicId?: string;
}

export interface SecureShipmentAuditEvent {
  id: number;
  eventType: string;
  actorUserId?: number | null;
  amount?: number | null;
  currency?: string | null;
  metadataJson?: string | null;
  createdAt: string;
}

export interface SecureShipmentDisputeResolveRequest {
  resolutionNotes?: string;
  partialAmount?: number;
}

export interface SecureShipmentExecutePaymentRequest {
  idempotencyKey: string;
}

export interface SecureShipmentReceipt {
  id?: number;
  paymentIntentId?: number;
  receiptNumber?: string;
  amount?: number;
  currency?: string;
  issuedAt?: string;
  [key: string]: unknown;
}
