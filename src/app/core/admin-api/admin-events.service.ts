import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { ApiResponse } from './api-response.models';
import { AdminEventPayload, KidsAttendee } from './admin-events.models';
import { buildApiUrl } from './api-url.util';

@Injectable({
  providedIn: 'root',
})
export class AdminEventsService {
  #http = inject(HttpClient);

  getGlobalEvents() {
    return this.#http.get<ApiResponse<unknown[]>>(buildApiUrl('admin/events'));
  }

  getEventsByBusiness(businessId: number | string, onlyUpcoming = false) {
    const suffix = onlyUpcoming ? '&onlyUpcoming=true' : '';
    return this.#http.get<ApiResponse<unknown[]>>(
      buildApiUrl(`events?clubId=${businessId}${suffix}`)
    );
  }

  createEvent(payload: AdminEventPayload) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl('events'), payload);
  }

  updateEvent(id: number | string, payload: AdminEventPayload) {
    return this.#http.put<ApiResponse<unknown>>(
      buildApiUrl(`events/${id}`),
      payload
    );
  }

  publishEvent(id: number | string) {
    return this.#http.put<ApiResponse<unknown>>(
      buildApiUrl(`events/${id}/publish`),
      {}
    );
  }

  cancelEvent(id: number | string) {
    return this.#http.put<ApiResponse<unknown>>(
      buildApiUrl(`events/${id}/cancel`),
      {}
    );
  }

  approveKidsAccess(eventId: number | string) {
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`kids-events/${eventId}/approve-access`),
      {}
    );
  }

  rejectKidsAccess(eventId: number | string) {
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`kids-events/${eventId}/reject-access`),
      {}
    );
  }

  getKidsAttendees(eventId: number | string) {
    return this.#http.get<ApiResponse<KidsAttendee[]>>(
      buildApiUrl(`kids-events/${eventId}/attendees`)
    );
  }
}
