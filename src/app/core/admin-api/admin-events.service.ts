import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ApiResponse } from './api-response.models';
import { AdminEventPayload, KidsAttendee } from './admin-events.models';
import { buildApiUrl } from './api-url.util';

@Injectable({
  providedIn: 'root',
})
export class AdminEventsService {
  #http = inject(HttpClient);

  getGlobalEvents(filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<unknown[]>>(buildApiUrl('admin/events'), {
      params: this.toParams(filters),
    });
  }

  /** Endpoint oficial — reemplaza GET /events?clubId= (legacy). */
  getEventsByBusiness(businessId: number | string, onlyUpcoming = false) {
    let params = new HttpParams();
    if (onlyUpcoming) params = params.set('onlyUpcoming', 'true');
    return this.#http.get<ApiResponse<unknown[]>>(buildApiUrl(`businesses/${businessId}/events`), { params });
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

  private toParams(filters: Record<string, string | number | undefined>): HttpParams {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        params = params.set(key, String(value));
      }
    });
    return params;
  }
}
