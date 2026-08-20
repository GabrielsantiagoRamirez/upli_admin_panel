import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { map } from 'rxjs';
import { ApiResponse } from './api-response.models';
import {
  OrganizerEventListItem,
  OrganizerEventPayload,
  OrganizerEventResponse,
  TicketsAttendanceReport,
  TicketsCatalogEvent,
  TicketsClubRewardRequest,
  TicketsSalesReport,
  TicketsValidateRequest,
  TicketsValidateResponse,
  normalizeBusinessEvent,
  toIsoFromLocal,
  toOrganizerEventId,
} from './admin-organizer-tickets.models';
import { buildApiUrl } from './api-url.util';

@Injectable({ providedIn: 'root' })
export class AdminOrganizerTicketsService {
  #http = inject(HttpClient);

  /** Lista eventos del negocio (incluye borradores). */
  listByBusiness(businessId: number | string) {
    return this.#http
      .get<ApiResponse<unknown[]>>(buildApiUrl(`businesses/${businessId}/events`))
      .pipe(
        map(response => {
          const rows = (response.value ?? response.data ?? []) as unknown[];
          const items = (Array.isArray(rows) ? rows : [])
            .filter((row): row is Record<string, unknown> => !!row && typeof row === 'object')
            .map(normalizeBusinessEvent);
          return { ...response, value: items, data: items } as ApiResponse<OrganizerEventListItem[]>;
        })
      );
  }

  /** Catálogo Tickets v1 (publicados / visibles). */
  listCatalog(filters: {
    city?: string;
    category?: string;
    organizer?: string;
    page?: number;
    pageSize?: number;
  } = {}) {
    let params = new HttpParams();
    if (filters.city) params = params.set('city', filters.city);
    if (filters.category) params = params.set('category', filters.category);
    if (filters.organizer) params = params.set('organizer', filters.organizer);
    if (filters.page) params = params.set('page', String(filters.page));
    if (filters.pageSize) params = params.set('pageSize', String(filters.pageSize));
    return this.#http.get<ApiResponse<{ items?: TicketsCatalogEvent[] } | TicketsCatalogEvent[]>>(
      buildApiUrl('v1/events'),
      { params }
    );
  }

  create(payload: OrganizerEventPayload) {
    return this.#http.post<ApiResponse<OrganizerEventResponse>>(
      buildApiUrl('v1/organizers/events'),
      this.toApiPayload(payload)
    );
  }

  update(eventId: string, payload: OrganizerEventPayload) {
    return this.#http.put<ApiResponse<OrganizerEventResponse>>(
      buildApiUrl(`v1/organizers/events/${toOrganizerEventId(eventId)}`),
      this.toApiPayload(payload)
    );
  }

  delete(eventId: string) {
    return this.#http.delete<ApiResponse<boolean>>(
      buildApiUrl(`v1/organizers/events/${toOrganizerEventId(eventId)}`)
    );
  }

  publish(eventId: string) {
    return this.#http.post<ApiResponse<OrganizerEventResponse>>(
      buildApiUrl(`v1/organizers/events/${toOrganizerEventId(eventId)}/publish`),
      {}
    );
  }

  sales(eventId: string) {
    return this.#http.get<ApiResponse<TicketsSalesReport>>(
      buildApiUrl(`v1/organizers/events/${toOrganizerEventId(eventId)}/sales`)
    );
  }

  attendance(eventId: string) {
    return this.#http.get<ApiResponse<TicketsAttendanceReport>>(
      buildApiUrl(`v1/organizers/events/${toOrganizerEventId(eventId)}/attendance`)
    );
  }

  validate(qr: string) {
    const body: TicketsValidateRequest = { qr: qr.trim() };
    return this.#http.post<ApiResponse<TicketsValidateResponse>>(
      buildApiUrl('v1/tickets/validate'),
      body
    );
  }

  clubCashback(payload: TicketsClubRewardRequest) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl('v1/club/cashback'), payload);
  }

  clubReward(payload: TicketsClubRewardRequest) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl('v1/club/reward'), payload);
  }

  private toApiPayload(payload: OrganizerEventPayload): Record<string, unknown> {
    return {
      businessId: Number(payload.businessId),
      title: payload.title.trim(),
      description: payload.description?.trim() || null,
      startsAt: toIsoFromLocal(payload.startsAt ?? null),
      endsAt: toIsoFromLocal(payload.endsAt ?? null),
      category: payload.category || 'events',
      imageUrl: payload.imageUrl?.trim() || null,
      isKidsEvent: !!payload.isKidsEvent,
      minAge: payload.minAge == null || payload.minAge === ('' as unknown) ? null : Number(payload.minAge),
      maxAge: payload.maxAge == null || payload.maxAge === ('' as unknown) ? null : Number(payload.maxAge),
      ticketPrice:
        payload.ticketPrice == null || payload.ticketPrice === ('' as unknown)
          ? null
          : Number(payload.ticketPrice),
      ticketCapacity:
        payload.ticketCapacity == null || payload.ticketCapacity === ('' as unknown)
          ? null
          : Number(payload.ticketCapacity),
      currency: (payload.currency || 'COP').toUpperCase(),
    };
  }
}
