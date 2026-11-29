export interface PaymentEngineRequestRow {
  id?: number;
  publicCode?: string;
  securityToken?: string;
  pinCode?: string | null;
  payUrl?: string;
  qrPayload?: string;
  mode?: number;
  modeName?: string;
  origin?: string;
  paymentMethod?: string;
  authorizationType?: string;
  creatorUserId?: number;
  payerUserId?: number | null;
  beneficiaryUserId?: number | null;
  authorizerUserId?: number | null;
  businessId?: number | null;
  creatorName?: string | null;
  payerName?: string | null;
  beneficiaryName?: string | null;
  merchantName?: string | null;
  amount?: number;
  estimatedAmount?: number | null;
  finalAmount?: number | null;
  currency?: string;
  concept?: string | null;
  status?: number;
  statusName?: string;
  expiresAt?: string | null;
  createdAt?: string;
  paidAt?: string | null;
  paymentReceiptId?: number | null;
  [key: string]: unknown;
}

export interface CreatePaymentEngineRequest {
  mode?: number;
  origin?: string;
  businessId?: number;
  amount: number;
  currency: string;
  concept?: string;
  generatePin?: boolean;
  payerUsername?: string | null;
  payerCiervoUserCode?: string | null;
}

export const PAYMENT_ENGINE_ORIGINS = [
  { value: '', label: 'Todos los orígenes' },
  { value: 'USER', label: 'Usuario' },
  { value: 'MERCHANT', label: 'Comercio' },
  { value: 'TRANSPORT', label: 'Transporte' },
  { value: 'KIDS', label: 'Kids' },
  { value: 'GROUP', label: 'Grupo' },
  { value: 'CHAT', label: 'Chat' },
  { value: 'QR', label: 'QR' },
  { value: 'NFC', label: 'NFC' },
  { value: 'MARKETPLACE', label: 'Marketplace' },
];

export const PAYMENT_ENGINE_STATUSES = [
  { value: '', label: 'Todos los estados' },
  { value: '7', label: 'Pagado (PAID)' },
  { value: '4', label: 'Requiere autorización' },
  { value: '12', label: 'Fondos insuficientes' },
  { value: '3', label: 'Pendiente' },
  { value: '1', label: 'Enviado' },
  { value: '9', label: 'Cancelado' },
  { value: '10', label: 'Expirado' },
  { value: '8', label: 'Rechazado' },
  { value: '11', label: 'Fallido' },
];
