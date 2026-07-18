import {
  KIDS_QR_SESSION_STATUSES,
  KidsQrApprovalStatus,
  KidsQrSessionStatus,
} from './admin-kids-qr.models';

const TERMINAL_SESSION_STATUSES = new Set<KidsQrSessionStatus>([7, 9, 10, 11, 12]);

export function normalizeKidsQrTake(value: unknown): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 100;
  return Math.min(500, Math.max(1, Math.trunc(parsed)));
}

export function kidsQrSessionStatusLabel(status: number): string {
  return KIDS_QR_SESSION_STATUSES.find(option => option.value === status)?.label ?? `Estado ${status}`;
}

export function kidsQrApprovalStatusLabel(status: KidsQrApprovalStatus | number): string {
  return ({ 0: 'Pendiente', 1: 'Aprobada', 2: 'Rechazada', 3: 'Expirada' } as Record<number, string>)[status]
    ?? `Estado ${status}`;
}

export function isKidsQrSessionTerminal(status: KidsQrSessionStatus | number): boolean {
  return TERMINAL_SESSION_STATUSES.has(status as KidsQrSessionStatus);
}
