import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { forkJoin, map, of, switchMap } from 'rxjs';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';

export interface NotificationItem {
  id: number;
  userId?: number;
  type?: string;
  title?: string;
  message?: string | null;
  resourceType?: string | null;
  resourceId?: string | number | null;
  category?: string | null;
  businessId?: number | null;
  eventId?: number | null;
  productId?: number | null;
  serviceId?: number | null;
  promotionId?: number | null;
  discountId?: number | null;
  giftCardId?: number | null;
  benefitId?: number | null;
  rewardId?: number | null;
  couponId?: number | null;
  bookingId?: number | null;
  ticketId?: number | null;
  qrId?: number | null;
  deepLink?: string | null;
  metadataJson?: string | null;
  isRead?: boolean;
  createdAt?: string;
  readAt?: string | null;
}

export interface NotificationPreference {
  channel: string;
  eventType: string;
  category: string;
  isEnabled: boolean;
}

export interface ActivityFeedItem {
  type?: string;
  title?: string;
  message?: string | null;
  category?: string | null;
  businessId?: number | null;
  businessName?: string | null;
  eventId?: number | null;
  productId?: number | null;
  serviceId?: number | null;
  promotionId?: number | null;
  discountId?: number | null;
  giftCardId?: number | null;
  benefitId?: number | null;
  rewardId?: number | null;
  couponId?: number | null;
  bookingId?: number | null;
  ticketId?: number | null;
  qrId?: number | null;
  deepLink?: string | null;
  createdAt?: string;
}

export interface Paged<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ActivityFeedFilters {
  city?: string;
  countryCode?: string;
  categoryId?: string | number;
  businessId?: string | number;
  type?: string;
  experienceMode?: string;
  kidId?: string | number;
}

@Injectable({ providedIn: 'root' })
export class AdminNotificationsService {
  #http = inject(HttpClient);

  listNotifications(page = 1, pageSize = 30) {
    const params = new HttpParams().set('page', page).set('pageSize', pageSize);
    return this.#http.get<ApiResponse<Paged<NotificationItem>>>(buildApiUrl('notifications'), { params });
  }

  getPreferences() {
    return this.#http.get<ApiResponse<NotificationPreference[]>>(buildApiUrl('notifications/preferences'));
  }

  savePreferences(preferences: NotificationPreference[]) {
    if (!preferences.length) return of({ status: true, value: [] } as ApiResponse<NotificationPreference[]>);
    return forkJoin(preferences.map(pref => this.#http.put<ApiResponse<unknown>>(buildApiUrl('notifications/preferences'), {
      channel: pref.channel,
      eventType: pref.eventType,
      isEnabled: pref.isEnabled,
    }))).pipe(
      switchMap(() => this.getPreferences()),
      map(response => ({ ...response, value: response.value ?? response.data ?? preferences }))
    );
  }

  markRead(notificationId: number | string) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`notifications/${notificationId}/read`), {});
  }

  markAllRead() {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl('notifications/read-all'), {});
  }

  activityFeed(filters: ActivityFeedFilters = {}, page = 1, pageSize = 30) {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') params = params.set(key, String(value));
    }
    return this.#http.get<ApiResponse<Paged<ActivityFeedItem>>>(buildApiUrl('discovery/activity-feed'), { params });
  }

  dispatchActivityNotifications(payload: Record<string, unknown>) {
    return this.#http.post<ApiResponse<Record<string, unknown>>>(buildApiUrl('discovery/activity-notifications/dispatch'), payload);
  }
}
