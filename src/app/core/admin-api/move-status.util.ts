// Etiquetas y clases de estado para el módulo CIERVO MOVE.
import {
  MoveDocumentStatus,
  MoveDocumentType,
  MoveDriverStatus,
  MoveVehicleCategory,
  MoveVehicleStatus,
} from './admin-move.models';

export const MOVE_DRIVER_STATUS_OPTIONS = [
  { value: 'PendingReview', label: 'Pendiente de revisión' },
  { value: 'Approved', label: 'Aprobado' },
  { value: 'Rejected', label: 'Rechazado' },
  { value: 'Suspended', label: 'Suspendido' },
  { value: 'Blocked', label: 'Bloqueado' },
];

export const MOVE_DRIVER_ACTION_OPTIONS = [
  { value: 'approve', label: 'Aprobar' },
  { value: 'reject', label: 'Rechazar' },
  { value: 'suspend', label: 'Suspender' },
  { value: 'block', label: 'Bloquear' },
  { value: 'reactivate', label: 'Reactivar' },
];

export const MOVE_VEHICLE_CATEGORY_OPTIONS = [
  { value: MoveVehicleCategory.Moto, label: 'Moto' },
  { value: MoveVehicleCategory.Economy, label: 'Económico' },
  { value: MoveVehicleCategory.Comfort, label: 'Confort' },
  { value: MoveVehicleCategory.Xl, label: 'XL' },
  { value: MoveVehicleCategory.Premium, label: 'Premium' },
];

const DRIVER_STATUS_LABELS: Record<number, string> = {
  [MoveDriverStatus.PendingReview]: 'Pendiente de revisión',
  [MoveDriverStatus.Approved]: 'Aprobado',
  [MoveDriverStatus.Rejected]: 'Rechazado',
  [MoveDriverStatus.Suspended]: 'Suspendido',
  [MoveDriverStatus.Blocked]: 'Bloqueado',
};

const DRIVER_STATUS_CSS: Record<number, string> = {
  [MoveDriverStatus.PendingReview]: 'status-pending',
  [MoveDriverStatus.Approved]: 'status-approved',
  [MoveDriverStatus.Rejected]: 'status-rejected',
  [MoveDriverStatus.Suspended]: 'status-cancelled',
  [MoveDriverStatus.Blocked]: 'status-rejected',
};

const VEHICLE_STATUS_LABELS: Record<number, string> = {
  [MoveVehicleStatus.PendingReview]: 'Pendiente de revisión',
  [MoveVehicleStatus.Active]: 'Activo',
  [MoveVehicleStatus.Rejected]: 'Rechazado',
  [MoveVehicleStatus.Inactive]: 'Inactivo',
};

const VEHICLE_STATUS_CSS: Record<number, string> = {
  [MoveVehicleStatus.PendingReview]: 'status-pending',
  [MoveVehicleStatus.Active]: 'status-approved',
  [MoveVehicleStatus.Rejected]: 'status-rejected',
  [MoveVehicleStatus.Inactive]: 'status-cancelled',
};

const DOCUMENT_STATUS_LABELS: Record<number, string> = {
  [MoveDocumentStatus.Pending]: 'Pendiente',
  [MoveDocumentStatus.Approved]: 'Aprobado',
  [MoveDocumentStatus.Rejected]: 'Rechazado',
  [MoveDocumentStatus.Expired]: 'Expirado',
};

const DOCUMENT_STATUS_CSS: Record<number, string> = {
  [MoveDocumentStatus.Pending]: 'status-pending',
  [MoveDocumentStatus.Approved]: 'status-approved',
  [MoveDocumentStatus.Rejected]: 'status-rejected',
  [MoveDocumentStatus.Expired]: 'status-expired',
};

const DOCUMENT_TYPE_LABELS: Record<number, string> = {
  [MoveDocumentType.DriverLicense]: 'Licencia de conducir',
  [MoveDocumentType.NationalId]: 'Documento de identidad',
  [MoveDocumentType.VehicleRegistration]: 'Tarjeta de propiedad',
  [MoveDocumentType.Insurance]: 'Seguro',
  [MoveDocumentType.CriminalRecord]: 'Antecedentes',
  [MoveDocumentType.ProfilePhoto]: 'Foto de perfil',
  [MoveDocumentType.VehiclePhoto]: 'Foto del vehículo',
  [MoveDocumentType.Other]: 'Otro',
};

const VEHICLE_CATEGORY_LABELS: Record<number, string> = {
  [MoveVehicleCategory.Moto]: 'Moto',
  [MoveVehicleCategory.Economy]: 'Económico',
  [MoveVehicleCategory.Comfort]: 'Confort',
  [MoveVehicleCategory.Xl]: 'XL',
  [MoveVehicleCategory.Premium]: 'Premium',
};

const DRIVER_STATUS_BY_NAME: Record<string, number> = {
  pendingreview: MoveDriverStatus.PendingReview,
  approved: MoveDriverStatus.Approved,
  rejected: MoveDriverStatus.Rejected,
  suspended: MoveDriverStatus.Suspended,
  blocked: MoveDriverStatus.Blocked,
};

const VEHICLE_STATUS_BY_NAME: Record<string, number> = {
  pendingreview: MoveVehicleStatus.PendingReview,
  active: MoveVehicleStatus.Active,
  rejected: MoveVehicleStatus.Rejected,
  inactive: MoveVehicleStatus.Inactive,
};

const DOCUMENT_STATUS_BY_NAME: Record<string, number> = {
  pending: MoveDocumentStatus.Pending,
  approved: MoveDocumentStatus.Approved,
  rejected: MoveDocumentStatus.Rejected,
  expired: MoveDocumentStatus.Expired,
};

function normalizeStatusKey(value: unknown): number | null {
  if (value == null || value === '') return null;
  const numeric = Number(value);
  if (Number.isFinite(numeric)) return numeric;
  const normalized = String(value).trim().toLowerCase().replace(/[\s_-]+/g, '');
  return (
    DRIVER_STATUS_BY_NAME[normalized]
    ?? VEHICLE_STATUS_BY_NAME[normalized]
    ?? DOCUMENT_STATUS_BY_NAME[normalized]
    ?? null
  );
}

function label(map: Record<number, string>, value: unknown, name?: string, fallbackPrefix = ''): string {
  const key = normalizeStatusKey(value);
  if (key != null && map[key]) return map[key];
  if (name) return name;
  if (fallbackPrefix && key != null) return `${fallbackPrefix} ${key}`;
  return value != null ? String(value) : '-';
}

function statusClass(map: Record<number, string>, value: unknown): string {
  const key = normalizeStatusKey(value);
  if (key != null && map[key]) return map[key];
  return 'status-unknown';
}

export function moveDriverStatusLabel(status: unknown, name?: string, statusLabel?: string | null): string {
  if (statusLabel) return statusLabel;
  return label(DRIVER_STATUS_LABELS, status, name);
}
export function moveDriverStatusClass(status: unknown): string {
  return statusClass(DRIVER_STATUS_CSS, status);
}

export function moveVehicleStatusLabel(status: unknown, name?: string): string {
  return label(VEHICLE_STATUS_LABELS, status, name);
}
export function moveVehicleStatusClass(status: unknown): string {
  return statusClass(VEHICLE_STATUS_CSS, status);
}

export function moveDocumentStatusLabel(status: unknown, name?: string): string {
  return label(DOCUMENT_STATUS_LABELS, status, name);
}
export function moveDocumentStatusClass(status: unknown): string {
  return statusClass(DOCUMENT_STATUS_CSS, status);
}

export function moveDocumentTypeLabel(type: unknown, name?: string): string {
  return label(DOCUMENT_TYPE_LABELS, type, name);
}

export function moveVehicleCategoryLabel(category: unknown, name?: string): string {
  return label(VEHICLE_CATEGORY_LABELS, category, name, 'Categoría');
}

/** % decimal (0.09) → "9%". */
export function formatPct(value: unknown): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return '-';
  return `${(num * 100).toLocaleString('es-CO', { maximumFractionDigits: 2 })}%`;
}
