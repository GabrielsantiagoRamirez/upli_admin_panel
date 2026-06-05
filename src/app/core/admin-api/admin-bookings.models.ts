export interface AdminBooking {
  id?: number | string;
  status?: string | number;
  [key: string]: unknown;
}

export interface UpdateBookingStatusRequest {
  [key: string]: unknown;
}
