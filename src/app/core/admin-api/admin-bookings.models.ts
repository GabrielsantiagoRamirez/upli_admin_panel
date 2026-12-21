export type BookingStatus = 'Pending' | 'Confirmed' | 'Rejected' | 'Cancelled' | 'Attended' | 'NoShow' | 'pending' | 'confirmed' | 'rejected' | 'cancelled' | 'completed';
export type BookingType = 'General' | 'Ticket' | 'Table' | 'Box' | 'Service' | 'SpecialService';
export type BookingOptionType = 'General' | 'Ticket' | 'Table' | 'Box' | 'SpecialService';

export interface AdminBooking {
  id: number | string;
  publicCode: string;
  clientUserId?: number;
  clientName?: string;
  businessId: number;
  businessName?: string;
  conversationId?: number | null;
  eventId?: number | null;
  eventBookingOptionId?: number | null;
  serviceId?: number | null;
  promotionId?: number | null;
  bookingType: BookingType;
  bookingDate: string;
  peopleCount: number;
  notes?: string | null;
  totalAmount?: number | null;
  currency: string;
  status: BookingStatus;
  qrId?: string | number;
  qrToken?: string;
  qrPayload?: string;
  [key: string]: unknown;
}

export interface BookingFilters { code?: string; client?: string; phone?: string; status?: string; date?: string; businessId?: string | number; page?: number; pageSize?: number; }
export interface BookingStateRequest { reason?: string; }
export interface CreateBookingRequest {
  clientUserId: number; conversationId?: number | null; eventId?: number | null;
  eventBookingOptionId?: number | null; serviceId?: number | null; promotionId?: number | null;
  paymentIntentId?: number | null; bookingType: BookingType; bookingDate: string;
  peopleCount: number; notes?: string | null; totalAmount?: number | null; currency: string;
}
export interface CreateDirectReservationRequest {
  reservableOptionId: number;
  date: string;
  time: string;
  peopleCount: number;
  notes?: string | null;
}
export interface ResolvedClient { userId?: number; clientUserId?: number; name?: string; fullName?: string; email?: string; phone?: string; ciervoCode?: string; [key: string]: unknown; }
export interface BookingOption { id?: number; eventId?: number; type: BookingOptionType; name: string; capacity: number; availableQuantity: number; price: number; currency: string; startsAt?: string | null; endsAt?: string | null; isActive: boolean; }
export type CreateBookingOptionRequest = Omit<BookingOption, 'id' | 'eventId'>;
export interface ReservableOption { id?: number; name?: string; title?: string; capacity?: number; peopleCapacity?: number; price?: number; currency?: string; isActive?: boolean; [key: string]: unknown; }
