import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ApiResponse } from './api-response.models';
import {
  AdminBooking,
  UpdateBookingStatusRequest,
} from './admin-bookings.models';
import { buildApiUrl } from './api-url.util';

@Injectable({
  providedIn: 'root',
})
export class AdminBookingsService {
  #http = inject(HttpClient);

  getGlobalBookings() {
    return this.#http.get<ApiResponse<AdminBooking[]>>(buildApiUrl('admin/bookings'));
  }

  getBookingsByBusiness(businessId: number | string) {
    return this.#http.get<ApiResponse<AdminBooking[]>>(
      buildApiUrl(`bookings/by-business/${businessId}`)
    );
  }

  updateBookingStatus(id: number | string, payload: UpdateBookingStatusRequest) {
    return this.#http.put<ApiResponse<AdminBooking>>(
      buildApiUrl(`bookings/${id}/status`),
      payload
    );
  }
}
