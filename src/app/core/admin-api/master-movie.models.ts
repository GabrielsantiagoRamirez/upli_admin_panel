import { Id } from './master-kids.models';

export interface MasterMovieReservation {
  id: Id;
  status?: number | string;
  movieTitle?: string;
  cinemaName?: string;
  showtimeStartsAt?: string;
  totalAmount?: number;
  currency?: string;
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
  type: string;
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
