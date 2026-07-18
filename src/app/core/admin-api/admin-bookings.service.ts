import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { AdminBooking, BookingFilters, BookingOption, BookingStateRequest, CreateBookingOptionRequest, CreateBookingRequest, CreateDirectReservationRequest, ReservableOption, ResolvedClient } from './admin-bookings.models';
import { buildApiUrl } from './api-url.util';

@Injectable({ providedIn: 'root' })
export class AdminBookingsService {
  #http = inject(HttpClient);

  getAdminBookings() {
    return this.#http.get<ApiResponse<AdminBooking[]>>(buildApiUrl('admin/bookings'));
  }

  updateAdminBookingStatus(bookingId: number | string, status: string) {
    return this.#http.put<ApiResponse<AdminBooking>>(
      buildApiUrl(`bookings/${bookingId}/status`),
      { status }
    );
  }

  getBookings(businessId: number | string, filters: BookingFilters = {}) {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => { if (value !== undefined && value !== '') params = params.set(key, value); });
    return this.#http.get<ApiResponse<AdminBooking[]>>(buildApiUrl(`businesses/${businessId}/bookings`), { params });
  }
  getByCode(publicCode: string) { return this.#http.get<ApiResponse<AdminBooking>>(buildApiUrl(`bookings/by-code/${encodeURIComponent(publicCode.trim())}`)); }
  resolveClient(businessId: number | string, ciervoCode: string) {
    return this.#http.get<ApiResponse<ResolvedClient>>(buildApiUrl(`businesses/${businessId}/clients/resolve`), { params: { ciervoCode } });
  }
  create(businessId: number | string, payload: CreateBookingRequest) { return this.#http.post<ApiResponse<AdminBooking>>(buildApiUrl(`businesses/${businessId}/bookings`), payload); }
  createDirectReservation(businessId: number | string, payload: CreateDirectReservationRequest) {
    return this.#http.post<ApiResponse<AdminBooking>>(buildApiUrl(`businesses/${businessId}/reservations`), payload);
  }
  getReservableOptions(businessId: number | string) {
    return this.#http.get<ApiResponse<ReservableOption[]>>(buildApiUrl(`businesses/${businessId}/reservable-options`));
  }
  updateReservationStatus(businessId: number | string, reservationId: number | string, status: string, payload: BookingStateRequest = {}) {
    return this.#http.put<ApiResponse<AdminBooking>>(buildApiUrl(`businesses/${businessId}/reservations/${reservationId}/status`), { status, ...payload });
  }
  transition(businessId: number | string, bookingId: number | string, action: 'confirm'|'reject'|'cancel'|'attend'|'no-show', payload: BookingStateRequest = {}) {
    return this.#http.post<ApiResponse<AdminBooking>>(buildApiUrl(`businesses/${businessId}/bookings/${bookingId}/${action}`), payload);
  }
  getBookingOptions(eventId: number | string) { return this.#http.get<ApiResponse<BookingOption[]>>(buildApiUrl(`events/${eventId}/booking-options`)); }
  createBookingOption(businessId: number | string, eventId: number | string, payload: CreateBookingOptionRequest) {
    return this.#http.post<ApiResponse<BookingOption>>(buildApiUrl(`businesses/${businessId}/events/${eventId}/booking-options`), payload);
  }
}
