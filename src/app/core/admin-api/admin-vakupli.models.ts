/** Contrato: docs/VAKUPLY-API-CONTRACT.md, docs/ADMIN-PAYMENTS-CONTRACT.md */

export interface VakupliGroupRow {
  id?: number | string;
  code?: string;
  name?: string;
  status?: number | string;
  createdByUserId?: number | string;
  selectedBusinessId?: number | string | null;
  createdAt?: string;
  totalContributions?: number;
  paidContributions?: number;
  [key: string]: unknown;
}

export interface VakupliContributionRow {
  id?: number | string;
  participantId?: number | string;
  amount?: number;
  currency?: string;
  contributionStatus?: number | string;
  paymentIntentId?: number | string | null;
  paymentTransactionId?: number | string | null;
  [key: string]: unknown;
}

export interface VakupliGroupFilters {
  page?: number;
  pageSize?: number;
  status?: string | number;
  createdByUserId?: string | number;
  createdByCiervoId?: string;
  code?: string;
  [key: string]: string | number | undefined;
}

export const VAKUPLI_GROUP_STATUS: Record<number, string> = {
  0: 'Borrador',
  1: 'Activo',
  2: 'Confirmado',
  3: 'Completado',
  4: 'Cancelado',
};

export const VAKUPLI_CONTRIBUTION_STATUS: Record<number, string> = {
  0: 'Pendiente',
  1: 'Aceptado',
  2: 'Rechazado',
  3: 'Cancelado',
  4: 'Expirado',
  5: 'Pagado',
};

export function vakupliGroupStatusLabel(status: unknown): string {
  const n = Number(status);
  return VAKUPLI_GROUP_STATUS[n] ?? (status ? String(status) : '-');
}

export function vakupliContributionStatusLabel(status: unknown): string {
  const n = Number(status);
  return VAKUPLI_CONTRIBUTION_STATUS[n] ?? (status ? String(status) : '-');
}
