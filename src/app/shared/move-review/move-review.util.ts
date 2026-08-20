import { MoveDriverStatus } from '../../core/admin-api/admin-move.models';
import type {
  MoveReviewActionOption,
  MoveReviewSubject,
  MoveParsedStatus,
} from './move-review.types';

const STATUS_BY_NUMBER: Record<number, MoveParsedStatus> = {
  [MoveDriverStatus.Draft]: { key: 'draft', label: 'Borrador' },
  [MoveDriverStatus.PendingReview]: { key: 'pending', label: 'Pendiente de revisión' },
  [MoveDriverStatus.Approved]: { key: 'approved', label: 'Aprobado' },
  [MoveDriverStatus.Rejected]: { key: 'rejected', label: 'Rechazado' },
  [MoveDriverStatus.Suspended]: { key: 'suspended', label: 'Suspendido' },
  [MoveDriverStatus.Blocked]: { key: 'blocked', label: 'Bloqueado' },
};

const STATUS_BY_NAME: Record<string, MoveParsedStatus> = {
  approved: STATUS_BY_NUMBER[MoveDriverStatus.Approved],
  blocked: STATUS_BY_NUMBER[MoveDriverStatus.Blocked],
  draft: STATUS_BY_NUMBER[MoveDriverStatus.Draft],
  pending: STATUS_BY_NUMBER[MoveDriverStatus.PendingReview],
  pendingreview: STATUS_BY_NUMBER[MoveDriverStatus.PendingReview],
  rejected: STATUS_BY_NUMBER[MoveDriverStatus.Rejected],
  suspended: STATUS_BY_NUMBER[MoveDriverStatus.Suspended],
};

export function parseMoveReviewStatus(value: unknown): MoveParsedStatus {
  if (typeof value === 'number' && Number.isInteger(value)) {
    return STATUS_BY_NUMBER[value] ?? { key: 'unknown', label: `Estado desconocido (${value})` };
  }

  const raw = typeof value === 'string' ? value.trim() : '';
  if (/^-?\d+$/.test(raw)) {
    const numeric = Number(raw);
    return STATUS_BY_NUMBER[numeric] ?? { key: 'unknown', label: `Estado desconocido (${raw})` };
  }

  const known = STATUS_BY_NAME[raw.replace(/[\s_-]/g, '').toLowerCase()];
  if (known) return known;
  return { key: 'unknown', label: raw ? `Estado desconocido (${raw})` : 'Estado no disponible' };
}

const ITEM_ACTIONS: MoveReviewActionOption[] = [
  { action: 'approve', label: 'Aprobar', reasonRequired: false },
  { action: 'reject', label: 'Rechazar', reasonRequired: true },
  { action: 'request-correction', label: 'Pedir corrección', reasonRequired: true },
];

const PROFILE_ACTIONS: MoveReviewActionOption[] = [
  ...ITEM_ACTIONS,
  { action: 'suspend', label: 'Suspender', reasonRequired: true },
  { action: 'reactivate', label: 'Reactivar', reasonRequired: false },
];

export function moveReviewActionsFor(subject: MoveReviewSubject): MoveReviewActionOption[] {
  return subject === 'profile' ? PROFILE_ACTIONS : ITEM_ACTIONS;
}

export function isValidMoveRowVersion(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 64) return false;
  try {
    const decoded = atob(value);
    return decoded.length === 8 && btoa(decoded) === value;
  } catch {
    return false;
  }
}
