import { PaymentIntentStatus } from './admin-payments.models';

const LABELS: Record<string, string> = {
  pending: 'Pendiente',
  processing: 'Procesando',
  approved: 'Aprobado',
  rejected: 'Rechazado',
  cancelled: 'Cancelado',
  expired: 'Expirado',
};

const CSS: Record<string, string> = {
  pending: 'status-pending',
  processing: 'status-processing',
  approved: 'status-approved',
  rejected: 'status-rejected',
  cancelled: 'status-cancelled',
  expired: 'status-expired',
};

export function paymentStatusLabel(status: PaymentIntentStatus | undefined | null): string {
  const key = String(status ?? '').toLowerCase();
  return LABELS[key] ?? (status ? String(status) : '-');
}

export function paymentStatusClass(status: PaymentIntentStatus | undefined | null): string {
  const key = String(status ?? '').toLowerCase();
  return CSS[key] ?? 'status-unknown';
}

export const PAYMENT_STATUS_OPTIONS = Object.entries(LABELS).map(([value, label]) => ({ value, label }));

export const PAYMENT_TYPE_OPTIONS = [
  { value: 'wallet_recharge', label: 'Recarga wallet' },
  { value: 'membership_subscription', label: 'Membresía' },
  { value: 'delivery_order', label: 'Delivery' },
  { value: 'booking', label: 'Reserva' },
  { value: 'event_ticket', label: 'Ticket evento' },
  { value: 'secure_shipment', label: 'Envío seguro' },
];
