const LABELS: Record<string, string> = {
  CREATED: 'Creado',
  SENT: 'Enviado',
  VIEWED: 'Visto',
  PENDING: 'Pendiente',
  REQUIRES_AUTHORIZATION: 'Requiere autorización',
  AUTHORIZED: 'Autorizado',
  PROCESSING: 'Procesando',
  PAID: 'Pagado',
  REJECTED: 'Rechazado',
  CANCELLED: 'Cancelado',
  EXPIRED: 'Expirado',
  FAILED: 'Fallido',
  INSUFFICIENT_FUNDS: 'Fondos insuficientes',
  BLOCKED: 'Bloqueado',
  UNKNOWN: 'Desconocido',
};

const CSS: Record<string, string> = {
  CREATED: 'status-pending',
  SENT: 'status-pending',
  VIEWED: 'status-pending',
  PENDING: 'status-pending',
  REQUIRES_AUTHORIZATION: 'status-pending',
  AUTHORIZED: 'status-processing',
  PROCESSING: 'status-processing',
  PAID: 'status-approved',
  REJECTED: 'status-rejected',
  FAILED: 'status-rejected',
  INSUFFICIENT_FUNDS: 'status-rejected',
  BLOCKED: 'status-rejected',
  CANCELLED: 'status-cancelled',
  EXPIRED: 'status-expired',
  UNKNOWN: 'status-unknown',
};

export function paymentEngineStatusLabel(statusName?: string | null, status?: number | null): string {
  const key = String(statusName ?? '').trim().toUpperCase();
  if (key && LABELS[key]) return LABELS[key];
  if (typeof status === 'number') return `Estado ${status}`;
  return statusName ? String(statusName) : '-';
}

export function paymentEngineStatusClass(statusName?: string | null): string {
  const key = String(statusName ?? '').trim().toUpperCase();
  return CSS[key] ?? 'status-unknown';
}
