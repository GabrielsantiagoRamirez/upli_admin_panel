import { ContentPaymentStatus, ContentResourceStatus } from './admin-paid-content.models';

const PAYMENT_LABELS: Record<string, string> = {
  pending: 'Pendiente',
  succeeded: 'Confirmado',
  failed: 'Fallido',
  expired: 'Expirado',
  cancelled: 'Cancelado',
  approved: 'Confirmado',
  processing: 'Procesando',
};

const PAYMENT_CSS: Record<string, string> = {
  pending: 'status-pending',
  succeeded: 'status-approved',
  approved: 'status-approved',
  failed: 'status-rejected',
  expired: 'status-expired',
  cancelled: 'status-cancelled',
  processing: 'status-processing',
};

const RESOURCE_LABELS: Record<string, string> = {
  draft: 'Borrador',
  pendingpayment: 'Pendiente de pago',
  paid: 'Pagado',
  scheduled: 'Programado',
  active: 'Activo',
  suspended: 'Suspendido',
  rejected: 'Rechazado',
  paymentfailed: 'Pago fallido',
  hidden: 'Oculto',
};

const RESOURCE_CSS: Record<string, string> = {
  draft: 'status-muted',
  pendingpayment: 'status-pending',
  paid: 'status-approved',
  scheduled: 'status-processing',
  active: 'status-approved',
  suspended: 'status-rejected',
  rejected: 'status-rejected',
  paymentfailed: 'status-rejected',
  hidden: 'status-muted',
};

export const CONTENT_PAYMENT_STATUS_OPTIONS = [
  { value: 'Pending', label: 'Pendiente' },
  { value: 'Succeeded', label: 'Confirmado' },
  { value: 'Failed', label: 'Fallido' },
  { value: 'Expired', label: 'Expirado' },
  { value: 'Cancelled', label: 'Cancelado' },
];

export const CONTENT_RESOURCE_STATUS_OPTIONS = [
  { value: 'Draft', label: 'Borrador' },
  { value: 'PendingPayment', label: 'Pendiente de pago' },
  { value: 'Paid', label: 'Pagado' },
  { value: 'Scheduled', label: 'Programado' },
  { value: 'Active', label: 'Activo' },
  { value: 'Suspended', label: 'Suspendido' },
  { value: 'Rejected', label: 'Rechazado' },
  { value: 'PaymentFailed', label: 'Pago fallido' },
  { value: 'Hidden', label: 'Oculto' },
];

export const CONTENT_TYPE_OPTIONS = [
  { value: 'AdCampaign', label: 'Publicidad' },
  { value: 'Promotion', label: 'Promoción' },
  { value: 'Bonus', label: 'Bono' },
  { value: 'Product', label: 'Producto' },
  { value: 'HighlightedContent', label: 'Contenido destacado' },
];

export function contentPaymentStatusLabel(status: ContentPaymentStatus | undefined | null): string {
  const key = String(status ?? '').toLowerCase();
  return PAYMENT_LABELS[key] ?? (status ? String(status) : '-');
}

export function contentPaymentStatusClass(status: ContentPaymentStatus | undefined | null): string {
  const key = String(status ?? '').toLowerCase();
  return PAYMENT_CSS[key] ?? 'status-unknown';
}

export function contentResourceStatusLabel(status: ContentResourceStatus | undefined | null): string {
  const key = String(status ?? '').toLowerCase().replace(/[\s_-]/g, '');
  return RESOURCE_LABELS[key] ?? (status ? String(status) : '-');
}

export function contentResourceStatusClass(status: ContentResourceStatus | undefined | null): string {
  const key = String(status ?? '').toLowerCase().replace(/[\s_-]/g, '');
  return RESOURCE_CSS[key] ?? 'status-unknown';
}

export function publicationBadgeLabel(item: {
  isAutoPublished?: boolean;
  paymentStatus?: string;
  resourceStatus?: string;
  isManuallySuspended?: boolean;
  isManuallyRejected?: boolean;
}): string {
  if (item.isManuallySuspended) return 'Suspendido por admin';
  if (item.isManuallyRejected) return 'Rechazado por admin';
  if (item.isAutoPublished) return 'Auto-publicado';
  const payment = String(item.paymentStatus ?? '').toLowerCase();
  if (payment === 'failed') return 'Falló pago';
  if (payment === 'pending' || payment === 'processing') return 'Pendiente de pago';
  const resource = String(item.resourceStatus ?? '').toLowerCase();
  if (resource === 'active' || resource === 'paid') return 'Auto-publicado';
  return 'En revisión';
}

export function publicationBadgeClass(item: {
  isAutoPublished?: boolean;
  paymentStatus?: string;
  isManuallySuspended?: boolean;
  isManuallyRejected?: boolean;
}): string {
  if (item.isManuallySuspended || item.isManuallyRejected) return 'status-rejected';
  if (item.isAutoPublished) return 'status-approved';
  const payment = String(item.paymentStatus ?? '').toLowerCase();
  if (payment === 'failed') return 'status-rejected';
  if (payment === 'pending') return 'status-pending';
  return 'status-muted';
}

export function formatAdminMoney(value: unknown, currency = 'COP'): string {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount)) return '-';
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency }).format(amount);
}

export function formatAdminDate(value: unknown): string {
  if (!value) return '-';
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat('es-CO', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short',
  }).format(date);
}
