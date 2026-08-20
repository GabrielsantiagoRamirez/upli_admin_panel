import { Id } from './master-kids.models';

export enum MovieRequestStatus { Pending = 1, Approved = 2, Rejected = 3, Cancelled = 4, Expired = 5, Reserved = 6 }
export enum MovieReservationStatus { Draft = 1, SeatsHeld = 2, PendingPayment = 3, Confirmed = 4, Cancelled = 5, Expired = 6, Refunded = 7, Completed = 8 }
export enum CinemaSeatType { Standard = 1, Premium = 2, Accessible = 3, Companion = 4 }
export enum MoviePaymentMethod { Wallet = 1 }

export interface MovieAliasFields {
  conversationId?: number; chatId?: number; ticketCount?: number; tickets?: number;
}
export interface CreateMovieRequest extends MovieAliasFields {
  ciervoId?: string; movieId?: string; cinemaId?: string; showtimeId: string;
  seatType?: CinemaSeatType; idempotencyKey: string;
}
export interface MovieRequest {
  id: string; conversationId: number; showtimeId: string; movieId: string; cinemaId: string;
  requestedByUserId: number; requestedByRoleId: number; approvalUserId: number; approvalRoleId: number;
  childProfileId?: number | null; ticketCount: number; amount: number; currency: string;
  status: MovieRequestStatus; decisionReason?: string | null; createdAt: string; expiresAt: string;
  reservationId?: string | null; paymentMethod?: MoviePaymentMethod | null;
}
export interface MasterMovieReservation {
  id: Id;
  showtimeId?: string; movieId?: string; cinemaId?: string;
  status?: MovieReservationStatus | string;
  movieTitle?: string;
  cinemaName?: string;
  hallName?: string;
  showtimeStartsAt?: string;
  ticketCount?: number;
  totalAmount?: number;
  currency?: string;
  expiresAt?: string;
  paidAt?: string | null;
  paymentMethod?: MoviePaymentMethod | null;
  paymentReference?: string | null;
  createdAt?: string;
  [key: string]: unknown;
}

export interface MasterMovieHistoryItem {
  reservation: MasterMovieReservation;
  admissionQrIssued: boolean;
  admissionConsumed: boolean;
  [key: string]: unknown;
}

export interface MasterMovieHistoryPage {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  items: MasterMovieHistoryItem[];
  [key: string]: unknown;
}

export interface MasterMovieEvent {
  cursor: number;
  aggregateId?: string;
  aggregateType?: string;
  eventType?: string;
  type?: string;
  payloadJson?: string | null;
  createdAt: string;
  [key: string]: unknown;
}

export interface MasterMovieEventPage {
  nextCursor: number;
  hasMore: boolean;
  items: MasterMovieEvent[];
  [key: string]: unknown;
}

export function validateMovieAliases(value: MovieAliasFields, requireConversation: boolean): string | null {
  if (value.chatId != null && value.conversationId != null && value.chatId !== value.conversationId) {
    return 'chatId y conversationId deben coincidir.';
  }
  if (value.tickets != null && value.ticketCount != null && value.tickets !== value.ticketCount) {
    return 'tickets y ticketCount deben coincidir.';
  }
  const conversation = value.conversationId ?? value.chatId;
  const tickets = value.ticketCount ?? value.tickets;
  if (requireConversation && (!Number.isInteger(conversation) || conversation! <= 0)) {
    return 'chatId o conversationId es obligatorio.';
  }
  if (!Number.isInteger(tickets) || tickets! < 1 || tickets! > 20) {
    return 'tickets o ticketCount debe estar entre 1 y 20.';
  }
  return null;
}

export function validateMovieIdempotencyKey(key: string): string | null {
  const length = key.trim().length;
  return length < 8 || length > 100 ? 'idempotencyKey debe tener entre 8 y 100 caracteres.' : null;
}

export const canApproveMovieRequest = (status: MovieRequestStatus) => status === MovieRequestStatus.Pending;
export const canRejectMovieRequest = canApproveMovieRequest;
export const canCancelMovieRequest = (status: MovieRequestStatus) =>
  status === MovieRequestStatus.Pending || status === MovieRequestStatus.Approved;
export const canReserveMovieRequest = (status: MovieRequestStatus) => status === MovieRequestStatus.Approved;
