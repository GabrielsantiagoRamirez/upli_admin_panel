export interface OrganizerEventPayload {
  businessId: number;
  title: string;
  description?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  category?: string;
  imageUrl?: string | null;
  isKidsEvent?: boolean;
  minAge?: number | null;
  maxAge?: number | null;
  ticketPrice?: number | null;
  ticketCapacity?: number | null;
  currency?: string;
}

export interface OrganizerEventResponse {
  eventId: string;
  title: string;
  status: string;
  published: boolean;
}

export interface TicketsSalesReport {
  eventId: string;
  ticketsSold: number;
  ticketsUsed: number;
  ticketsCancelled: number;
  grossSales: number;
  currency: string;
}

export interface TicketsAttendanceReport {
  eventId: string;
  capacity: number;
  checkedIn: number;
  pending: number;
}

export interface TicketsValidateRequest {
  qr: string;
}

export interface TicketsValidateResponse {
  valid: boolean;
  ticketId?: string | null;
  holder?: string | null;
  status: string;
  entryTime?: string | null;
  message?: string | null;
}

export interface TicketsClubRewardRequest {
  userId: number;
  points?: number;
  cashbackAmount?: number | null;
  reason?: string;
  idempotencyKey?: string | null;
}

export interface TicketsCatalogEvent {
  id: string;
  source?: string;
  category?: string;
  title?: string;
  description?: string | null;
  imageUrl?: string | null;
  venue?: string | null;
  city?: string | null;
  organizer?: string | null;
  organizerBusinessId?: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  priceFrom?: number | null;
  currency?: string;
  availableSeats?: number | null;
  [key: string]: unknown;
}

/** Evento listado desde negocio (legacy) normalizado al formato organizers. */
export interface OrganizerEventListItem {
  eventId: string;
  numericId?: number | string | null;
  title: string;
  description?: string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  status: string;
  published: boolean;
  ticketPrice?: number | null;
  ticketCapacity?: number | null;
  currency?: string;
  isKidsEvent?: boolean;
  category?: string;
  [key: string]: unknown;
}

export const TICKET_CATEGORIES = [
  { value: 'concerts', label: 'Conciertos' },
  { value: 'events', label: 'Eventos' },
  { value: 'theater', label: 'Teatro' },
  { value: 'sports', label: 'Deportes' },
  { value: 'nightlife', label: 'Vida nocturna' },
  { value: 'kids', label: 'Kids' },
] as const;

export function emptyOrganizerEventPayload(businessId = 0): OrganizerEventPayload {
  const start = new Date();
  start.setMinutes(0, 0, 0);
  start.setHours(start.getHours() + 2);
  const end = new Date(start.getTime() + 3 * 60 * 60 * 1000);
  return {
    businessId,
    title: '',
    description: '',
    startsAt: toDateTimeLocal(start),
    endsAt: toDateTimeLocal(end),
    category: 'events',
    imageUrl: '',
    isKidsEvent: false,
    minAge: null,
    maxAge: null,
    ticketPrice: null,
    ticketCapacity: null,
    currency: 'COP',
  };
}

export function toOrganizerEventId(raw: unknown): string {
  const value = String(raw ?? '').trim();
  if (!value) return '';
  if (value.startsWith('event-') || value.startsWith('movie-') || value.startsWith('show-')) return value;
  if (/^\d+$/.test(value)) return `event-${value}`;
  return value;
}

export function organizerStatusLabel(status: unknown, published?: boolean): string {
  if (published === true) return 'Publicado';
  const key = String(status ?? '').toLowerCase();
  const map: Record<string, string> = {
    published: 'Publicado',
    pendingapproval: 'Pendiente de aprobacion',
    pending_approval: 'Pendiente de aprobacion',
    draft: 'Borrador',
    cancelled: 'Cancelado',
    approved: 'Aprobado',
    rejected: 'Rechazado',
  };
  return map[key.replace(/\s+/g, '')] ?? String(status ?? '-');
}

export function normalizeBusinessEvent(raw: Record<string, unknown>): OrganizerEventListItem {
  const numericId = raw['id'] ?? raw['eventId'] ?? raw['Id'];
  const eventId = toOrganizerEventId(raw['eventId'] ?? raw['EventId'] ?? numericId);
  const visible = raw['isVisibleToClient'] === true || raw['IsVisibleToClient'] === true || raw['published'] === true;
  const status = String(raw['status'] ?? raw['Status'] ?? raw['approvalStatus'] ?? (visible ? 'Published' : 'Draft'));
  return {
    eventId,
    numericId: numericId as number | string | null,
    title: String(raw['title'] ?? raw['Title'] ?? raw['name'] ?? 'Sin titulo'),
    description: (raw['description'] ?? raw['Description'] ?? null) as string | null,
    startsAt: (raw['startsAt'] ?? raw['StartsAt'] ?? raw['startDate'] ?? raw['StartDate'] ?? null) as string | null,
    endsAt: (raw['endsAt'] ?? raw['EndsAt'] ?? raw['endDate'] ?? raw['EndDate'] ?? null) as string | null,
    status,
    published: visible,
    ticketPrice: numberOrNull(raw['ticketPrice'] ?? raw['price'] ?? raw['Price']),
    ticketCapacity: numberOrNull(raw['ticketCapacity'] ?? raw['capacity'] ?? raw['Capacity']),
    currency: String(raw['currency'] ?? raw['Currency'] ?? 'COP'),
    isKidsEvent: raw['isKidsEvent'] === true || raw['IsKidsEvent'] === true,
    category: String(raw['category'] ?? raw['Category'] ?? 'events'),
  };
}

export function toDateTimeLocal(value: Date | string | null | undefined): string {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function toIsoFromLocal(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

function numberOrNull(value: unknown): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
