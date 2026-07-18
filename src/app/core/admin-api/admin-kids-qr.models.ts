export const KIDS_QR_SESSION_STATUSES = [
  { value: 1, label: 'QR escaneado' },
  { value: 2, label: 'Comercio encontrado' },
  { value: 3, label: 'Reglas validadas' },
  { value: 4, label: 'Esperando tutor' },
  { value: 5, label: 'Tutor revisando' },
  { value: 6, label: 'Aprobada' },
  { value: 7, label: 'Rechazada' },
  { value: 8, label: 'Procesando pago' },
  { value: 9, label: 'Pago exitoso' },
  { value: 10, label: 'Pago fallido' },
  { value: 11, label: 'Expirada' },
  { value: 12, label: 'Cancelada' },
] as const;

export type KidsQrSessionStatus = typeof KIDS_QR_SESSION_STATUSES[number]['value'];
export type KidsQrApprovalStatus = 0 | 1 | 2 | 3;

export interface AdminKidsQrSession {
  publicSessionId: string;
  childProfileId: number;
  businessId: number;
  amount: number;
  currency: string;
  status: KidsQrSessionStatus;
  approvalRequired: boolean;
  createdAt: string;
}

export interface AdminKidsQrApproval {
  id: number;
  publicApprovalId: string;
  kidsPaymentSessionId: number;
  guardianUserId: number;
  childProfileId: number;
  businessId: number;
  amount: number;
  currency: string;
  status: KidsQrApprovalStatus;
  biometricUsed: boolean;
  deviceInfo?: string | null;
  ipAddress?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  rejectionReason?: string | null;
  createdAt: string;
  approvedAt?: string | null;
  rejectedAt?: string | null;
  expiresAt?: string | null;
  [key: string]: unknown;
}

export interface AdminKidsQrMetrics {
  approved: number;
  rejected: number;
  pending: number;
  failed: number;
}
