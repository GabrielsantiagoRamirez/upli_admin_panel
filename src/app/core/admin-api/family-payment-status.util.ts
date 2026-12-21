import {
  FamilyPaymentApprovalRow,
  FamilyPaymentAuditRow,
  FamilyPaymentCardRow,
  FamilyPaymentDetail,
  FamilyPaymentNotificationRow,
  FamilyPaymentRow,
  FamilyPaymentTimelineStep,
} from './admin-family-payments.models';

const STATUS_CLASS: Record<string, string> = {
  COMPLETED: 'success',
  APPROVED: 'success',
  ACTIVE: 'success',
  Charged: 'success',
  VALIDATED: 'info',
  PROCESSING: 'info',
  PENDING_PARENT: 'warning',
  Pending: 'warning',
  REQUESTED: 'warning',
  REJECTED: 'danger',
  Rejected: 'danger',
  DECLINED: 'danger',
  EXPIRED: 'muted',
  Expired: 'muted',
  CANCELLED: 'muted',
  REMOVED: 'muted',
  FROZEN: 'warning',
};

export function familyPaymentStatusLabel(status?: string | number | null): string {
  if (status === undefined || status === null || status === '') return '-';
  return String(status);
}

export function familyPaymentStatusClass(status?: string | number | null): string {
  const key = String(status ?? '').trim();
  return STATUS_CLASS[key] ?? 'default';
}

export function familyPaymentFundSourceLabel(source?: string | null): string {
  const value = String(source ?? '').toLowerCase();
  if (value.includes('wallet') || value === 'kidswallet' || value === '1') return 'Wallet Kids';
  if (value.includes('parent') || value.includes('card') || value === '2') return 'Tarjeta tutor';
  return source ? String(source) : '-';
}

export function familyPaymentBrandLabel(brand?: string | null): string {
  const value = String(brand ?? '').toUpperCase();
  if (value === 'VISA') return 'Visa';
  if (value === 'MASTERCARD' || value === 'MASTER') return 'Mastercard';
  return brand ? String(brand) : '-';
}

export function maskCardLast4(last4?: string | null): string {
  if (!last4) return '-';
  const digits = String(last4).replace(/\D/g, '').slice(-4);
  return digits ? `•••• ${digits}` : '-';
}

export function sanitizeFamilyPaymentCard(row: FamilyPaymentCardRow): FamilyPaymentCardRow {
  const { cardToken, pan, providerCardId, ...safe } = row as Record<string, unknown>;
  return safe as FamilyPaymentCardRow;
}

export function paymentRowId(row: FamilyPaymentRow): string {
  return String(row.paymentId ?? row.id ?? '');
}

export function approvalRowId(row: FamilyPaymentApprovalRow): string {
  return String(row.approvalId ?? row.id ?? '');
}

export function auditActionLabel(row: FamilyPaymentAuditRow): string {
  return String(row.action ?? row.eventType ?? '-');
}

export function auditUserId(row: FamilyPaymentAuditRow): string {
  const id = row.userId ?? row.guardianUserId;
  return id != null ? String(id) : '-';
}

export function auditIp(row: FamilyPaymentAuditRow): string {
  if (row.ipAddress) return String(row.ipAddress);
  const meta = parseJson(row.metadataJson);
  const ip = meta['ipAddress'] ?? meta['ip'] ?? meta['clientIp'];
  return ip != null ? String(ip) : '-';
}

export function auditResult(row: FamilyPaymentAuditRow): string {
  if (row.result) return String(row.result);
  if (row.status != null && row.status !== '') return String(row.status);
  return '-';
}

export function notificationPayloadPretty(row: FamilyPaymentNotificationRow): string {
  const raw = row.payloadJson;
  if (!raw) return '-';
  if (typeof raw === 'string') {
    try {
      return JSON.stringify(JSON.parse(raw), null, 2);
    } catch {
      return raw;
    }
  }
  return JSON.stringify(raw, null, 2);
}

export function buildTimelineFromDetail(detail: FamilyPaymentDetail | null): FamilyPaymentTimelineStep[] {
  if (!detail) return [];
  if (detail.timeline?.length) return detail.timeline;

  const steps: FamilyPaymentTimelineStep[] = [
    { key: 'request', label: 'Solicitud', status: 'pending' },
    { key: 'validation', label: 'Validación', status: 'pending' },
    { key: 'approval', label: 'Aprobación', status: 'pending' },
    { key: 'charge', label: 'Cobro', status: 'pending' },
    { key: 'webhook', label: 'Webhook', status: 'pending' },
    { key: 'notifications', label: 'Notificaciones', status: 'pending' },
  ];

  const status = String(detail.status ?? '').toUpperCase();
  const events = [...(detail.auditLogs ?? []), ...(detail.notificationEvents ?? [])];
  const eventTypes = events.map(e => String(e.eventType ?? e.type ?? '').toLowerCase());

  const mark = (key: string, at?: string, detailText?: string, state: FamilyPaymentTimelineStep['status'] = 'done') => {
    const step = steps.find(s => s.key === key);
    if (step) {
      step.status = state;
      step.at = at ?? step.at;
      step.detail = detailText ?? step.detail;
    }
  };

  if (status) mark('request', detail.createdAt, `Estado: ${status}`);
  if (['VALIDATED', 'PENDING_PARENT', 'APPROVED', 'PROCESSING', 'COMPLETED'].includes(status) || eventTypes.some(t => t.includes('validated'))) {
    mark('validation', detail.createdAt);
  }
  if (['PENDING_PARENT'].includes(status)) mark('approval', undefined, 'Esperando tutor', 'pending');
  if (['APPROVED', 'PROCESSING', 'COMPLETED'].includes(status) || eventTypes.some(t => t.includes('approved'))) {
    mark('approval', detail.completedAt);
  }
  if (['REJECTED', 'DECLINED', 'CANCELLED'].includes(status) || eventTypes.some(t => t.includes('rejected') || t.includes('declined'))) {
    mark('approval', detail.completedAt, 'Rechazado', 'error');
  }
  if (['PROCESSING', 'COMPLETED'].includes(status) || eventTypes.some(t => t.includes('authorized') || t.includes('completed'))) {
    mark('charge', detail.completedAt);
  }
  if (eventTypes.some(t => t.includes('webhook') || t.includes('authorized'))) {
    mark('webhook', detail.completedAt);
  }
  if ((detail.notificationEvents?.length ?? 0) > 0 || eventTypes.some(t => t.startsWith('payment.'))) {
    mark('notifications', detail.notificationEvents?.[0]?.createdAt, `${detail.notificationEvents?.length ?? 0} evento(s)`);
  }

  return steps;
}

function parseJson(raw: string | Record<string, unknown> | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return {};
  }
}
