import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { AdminBooking, BookingFilters, BookingOption, BookingStateRequest, CreateBookingOptionRequest, CreateBookingRequest, CreateDirectReservationRequest, ReservableOption, ResolvedClient } from './admin-bookings.models';
import { buildApiUrl } from './api-url.util';

@Injectable({ providedIn: 'root' })
export class AdminBookingsService {
  #http = inject(HttpClient);

  getAdminBookings(filters: BookingFilters = {}) {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        params = params.set(key, String(value));
      }
    });
    return this.#http.get<ApiResponse<AdminBooking[] | { items?: AdminBooking[]; totalPages?: number }>>(
      buildApiUrl('admin/bookings'),
      { params },
    );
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
  getReservableBusinesses(params: { countryCode: string; city: string; latitude?: number; longitude?: number; page?: number; pageSize?: number }) {
    let query = new HttpParams().set('countryCode', params.countryCode).set('city', params.city);
    for (const key of ['latitude', 'longitude', 'page', 'pageSize'] as const) {
      const value = params[key];
      if (value !== undefined) query = query.set(key, String(value));
    }
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('businesses/reservable'), { params: query });
  }
  updateReservationStatus(businessId: number | string, reservationId: number | string, status: string, payload: BookingStateRequest = {}) {
    return this.#http.put<ApiResponse<AdminBooking>>(buildApiUrl(`businesses/${businessId}/reservations/${reservationId}/status`), { status, ...payload });
  }
  transition(businessId: number | string, bookingId: number | string, action: 'confirm'|'reject'|'cancel'|'attend'|'no-show', payload: BookingStateRequest = {}) {
    return this.#http.post<ApiResponse<AdminBooking>>(buildApiUrl(`businesses/${businessId}/bookings/${bookingId}/${action}`), payload);
  }
  getCalendar(businessId: number | string, from: string, to: string) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl(`businesses/${businessId}/bookings/calendar`), {
      params: new HttpParams().set('from', from).set('to', to),
    });
  }
  listTables(businessId: number | string) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl(`businesses/${businessId}/tables`));
  }
  createTable(businessId: number | string, payload: Record<string, unknown>) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`businesses/${businessId}/tables`), payload);
  }
  getCapacity(businessId: number | string) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl(`businesses/${businessId}/capacity`));
  }
  putCapacity(businessId: number | string, payload: Record<string, unknown>) {
    return this.#http.put<ApiResponse<unknown>>(buildApiUrl(`businesses/${businessId}/capacity`), payload);
  }
  remind(businessId: number | string, bookingId: number | string) {
    return this.#http.post<ApiResponse<AdminBooking>>(buildApiUrl(`businesses/${businessId}/bookings/${bookingId}/remind`), {});
  }
  checkIn(businessId: number | string, bookingId: number | string) {
    return this.#http.post<ApiResponse<AdminBooking>>(buildApiUrl(`businesses/${businessId}/bookings/${bookingId}/check-in`), {});
  }
  checkOut(businessId: number | string, bookingId: number | string) {
    return this.#http.post<ApiResponse<AdminBooking>>(buildApiUrl(`businesses/${businessId}/bookings/${bookingId}/check-out`), {});
  }
  listWaitlist(businessId: number | string) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl(`businesses/${businessId}/waitlist`));
  }
  createWaitlist(businessId: number | string, payload: Record<string, unknown>) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`businesses/${businessId}/waitlist`), payload);
  }
  getBookingOptions(eventId: number | string) { return this.#http.get<ApiResponse<BookingOption[]>>(buildApiUrl(`events/${eventId}/booking-options`)); }
  createBookingOption(businessId: number | string, eventId: number | string, payload: CreateBookingOptionRequest) {
    return this.#http.post<ApiResponse<BookingOption>>(buildApiUrl(`businesses/${businessId}/events/${eventId}/booking-options`), payload);
  }
}
