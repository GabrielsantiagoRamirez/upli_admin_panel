/** Contrato: docs/KIDS-CARD-API-CONTRACT.md, docs/ADMIN-PAYMENTS-CONTRACT.md */

export interface AdminKidsCard {
  id?: number | string;
  childProfileId?: number | string;
  guardianUserId?: number | string;
  cardPublicId?: string | null;
  balance?: number;
  currency?: string;
  statusId?: number;
  blockedAt?: string | null;
  [key: string]: unknown;
}

export interface AdminKidsApproval {
  id?: number | string;
  guardianUserId?: number | string;
  childProfileId?: number | string;
  businessId?: number | string;
  amount?: number;
  currency?: string;
  status?: number | string;
  statusName?: string;
  createdAt?: string;
  authorizedAt?: string;
  rejectedAt?: string;
  [key: string]: unknown;
}

export interface AdminKidsFilters {
  page?: number;
  pageSize?: number;
  take?: number;
  status?: string | number;
  businessId?: string | number;
  guardianCiervoId?: string;
  childCiervoId?: string;
  q?: string;
  [key: string]: string | number | undefined;
}

export const KIDS_APPROVAL_STATUS_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: '0', label: 'Pendiente' },
  { value: '1', label: 'Aprobado' },
  { value: '2', label: 'Rechazado' },
];

export function kidsApprovalStatusLabel(status: unknown): string {
  const key = String(status ?? '');
  if (key === '0' || key.toLowerCase() === 'pending') return 'Pendiente';
  if (key === '1' || key.toLowerCase() === 'approved') return 'Aprobado';
  if (key === '2' || key.toLowerCase() === 'rejected') return 'Rechazado';
  return status ? String(status) : '-';
}

export function kidsCardBlocked(card: AdminKidsCard): boolean {
  return !!card.blockedAt || card.statusId === 0;
}
