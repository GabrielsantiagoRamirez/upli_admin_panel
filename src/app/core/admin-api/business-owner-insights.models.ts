export interface BusinessReview {
  id?: number | string;
  userId?: number | string;
  userName?: string;
  rating?: number;
  comment?: string;
  status?: string;
  createdAt?: string;
  response?: string | null;
  businessResponse?: string | null;
  businessRespondedAt?: string | null;
}

export interface BusinessReviewsPage {
  items?: BusinessReview[];
  page?: number;
  pageSize?: number;
  totalPages?: number;
  averageRating?: number;
  totalReviews?: number;
}

export const ACTIVITY_TYPE_LABELS: Record<string, string> = {
  booking_confirmed: 'Reserva confirmada',
  payment_received: 'Pago recibido',
  order_delivered: 'Pedido entregado',
  chat_message: 'Mensaje chat',
  event_published: 'Evento publicado',
};

export function activityTypeLabel(type: string | undefined | null): string {
  const key = String(type ?? '').toLowerCase();
  return ACTIVITY_TYPE_LABELS[key] ?? (type ? String(type) : 'Actividad');
}

export interface BusinessFavoriteStats {
  totalFavorites?: number;
  favoritesThisMonth?: number;
  rankInCategory?: number;
  trend?: string;
}

export interface BusinessContentStatusItem {
  resourceType?: string;
  resourceId?: number | string;
  name?: string;
  status?: string;
  rejectionReason?: string | null;
  submittedAt?: string;
}

export interface BusinessContentStatusResponse {
  items?: BusinessContentStatusItem[];
}

export interface BusinessQrScanItem {
  id?: number | string;
  scannedAt?: string;
  staffName?: string;
  qrType?: string;
  result?: string;
  entityLabel?: string;
}

export interface BusinessQrScansPage {
  items?: BusinessQrScanItem[];
  page?: number;
  pageSize?: number;
  totalPages?: number;
}

export interface BusinessReportOverview {
  period?: string;
  bookingsTotal?: number;
  bookingsConfirmed?: number;
  revenueTotal?: number;
  ordersDelivered?: number;
  newCustomers?: number;
  adsImpressions?: number;
  adsClicks?: number;
  topServices?: Array<{ serviceId?: number; name?: string; count?: number; revenue?: number }>;
  currency?: string;
  [key: string]: unknown;
}

export interface BusinessReportBookings {
  from?: string;
  to?: string;
  total?: number;
  confirmed?: number;
  cancelled?: number;
  noShow?: number;
  byDay?: Array<{ date?: string; count?: number }>;
  [key: string]: unknown;
}

export interface BusinessReportRevenue {
  period?: string;
  total?: number;
  netToBusiness?: number;
  commissions?: number;
  byChannel?: Record<string, number>;
  currency?: string;
  [key: string]: unknown;
}

export interface BusinessReportDelivery {
  ordersTotal?: number;
  ordersDelivered?: number;
  averageDeliveryMinutes?: number;
  cancellationRate?: number;
  [key: string]: unknown;
}
