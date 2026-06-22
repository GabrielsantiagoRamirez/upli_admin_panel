import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminNotificationsService, ActivityFeedFilters, ActivityFeedItem, NotificationItem, NotificationPreference } from '../../../core/admin-api/admin-notifications.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { AlertService } from '../../../services/alert.service';

type Tab = 'center' | 'preferences' | 'activity' | 'dispatch';

const CATEGORY_GROUPS: Array<{ title: string; match: string[] }> = [
  { title: 'Descubrimiento', match: ['Discovery', 'new_business', 'new_event', 'new_product', 'new_service', 'new_promotion', 'new_discount', 'new_gift_card', 'new_benefit', 'new_coupon', 'nearby_activity'] },
  { title: 'Favoritos', match: ['Favorite', 'favorite_business_activity'] },
  { title: 'Familia/Ninos', match: ['Family', 'Kids'] },
  { title: 'Reservas/Eventos', match: ['Booking', 'Event', 'Ticket', 'booking_created', 'booking_confirmed', 'ticket_generated', 'ticket_used'] },
  { title: 'Domicilios', match: ['Delivery', 'delivery_assigned', 'delivery_delivered'] },
  { title: 'Seguridad', match: ['Security', 'Kyc', 'Fraud', 'kyc_approved', 'kyc_rejected', 'fraud_alert', 'qr_redeemed'] },
];

@Component({
  selector: 'app-admin-notifications',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './notifications.component.html',
  styleUrl: './notifications.component.scss',
})
export class AdminNotificationsComponent implements OnInit {
  #api = inject(AdminNotificationsService);
  #session = inject(AdminSessionService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);
  #context = inject(BusinessContextService);
  #router = inject(Router);

  activeTab = signal<Tab>('center');
  loading = signal(false);
  error = signal('');
  notifications = signal<NotificationItem[]>([]);
  preferences = signal<NotificationPreference[]>([]);
  feed = signal<ActivityFeedItem[]>([]);
  selected = signal<NotificationItem | ActivityFeedItem | null>(null);
  dispatchResult = signal<Record<string, unknown> | null>(null);
  page = signal(1);
  totalPages = signal(1);
  feedPage = signal(1);
  feedTotalPages = signal(1);

  filters: ActivityFeedFilters = {};
  dispatchPayload = '{\n  "type": "nearby_activity"\n}';

  isSuperAdmin = () => this.#session.isSuperAdmin();
  unreadCount = () => this.notifications().filter(item => !item.isRead).length;
  preferenceGroups = () => CATEGORY_GROUPS.map(group => ({
    title: group.title,
    items: this.preferences().filter(pref => this.matchesGroup(pref, group.match)),
  })).filter(group => group.items.length > 0);
  ungroupedPreferences = () => this.preferences().filter(pref => !CATEGORY_GROUPS.some(group => this.matchesGroup(pref, group.match)));

  ngOnInit(): void {
    this.loadNotifications();
    this.loadPreferences();
    this.loadFeed();
  }

  setTab(tab: Tab): void {
    this.activeTab.set(tab);
    this.error.set('');
    if (tab === 'center') this.loadNotifications();
    if (tab === 'preferences') this.loadPreferences();
    if (tab === 'activity') this.loadFeed();
  }

  loadNotifications(page = this.page()): void {
    this.loading.set(true);
    this.error.set('');
    this.#api.listNotifications(page).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) return this.error.set(response.msg ?? 'No se pudieron cargar notificaciones.');
        const value = response.value ?? response.data;
        this.notifications.set(value?.items ?? []);
        this.page.set(value?.page ?? page);
        this.totalPages.set(value?.totalPages ?? 1);
      },
      error: error => this.error.set(this.#errors.getErrorMessage(error)),
    });
  }

  loadPreferences(): void {
    this.#api.getPreferences().subscribe({
      next: response => {
        if (response.status === false) return this.error.set(response.msg ?? 'No se pudieron cargar preferencias.');
        this.preferences.set(response.value ?? response.data ?? []);
      },
      error: error => this.error.set(this.#errors.getErrorMessage(error)),
    });
  }

  savePreferences(): void {
    this.loading.set(true);
    this.error.set('');
    this.#api.savePreferences(this.preferences()).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) return this.error.set(response.msg ?? 'No se pudieron guardar preferencias.');
        this.preferences.set(response.value ?? response.data ?? this.preferences());
        this.#alerts.displaySuccess('Preferencias guardadas.');
      },
      error: error => this.error.set(this.#errors.getErrorMessage(error)),
    });
  }

  togglePreference(pref: NotificationPreference): void {
    this.preferences.update(items => items.map(item =>
      item.channel === pref.channel && item.eventType === pref.eventType
        ? { ...item, isEnabled: !item.isEnabled }
        : item
    ));
  }

  markRead(item: NotificationItem): void {
    this.#api.markRead(item.id).subscribe({
      next: response => {
        if (response.status === false) return this.#alerts.displayError(response.msg ?? 'No se pudo marcar como leida.');
        this.notifications.update(items => items.map(current => current.id === item.id ? { ...current, isRead: true, readAt: new Date().toISOString() } : current));
      },
      error: error => this.#alerts.displayError(this.#errors.getErrorMessage(error)),
    });
  }

  markAllRead(): void {
    this.#api.markAllRead().subscribe({
      next: response => {
        if (response.status === false) return this.#alerts.displayError(response.msg ?? 'No se pudieron marcar todas.');
        const readAt = new Date().toISOString();
        this.notifications.update(items => items.map(item => ({ ...item, isRead: true, readAt })));
      },
      error: error => this.#alerts.displayError(this.#errors.getErrorMessage(error)),
    });
  }

  loadFeed(page = this.feedPage()): void {
    this.#api.activityFeed(this.filters, page).subscribe({
      next: response => {
        if (response.status === false) return this.error.set(response.msg ?? 'No se pudo cargar actividad.');
        const value = response.value ?? response.data;
        this.feed.set(value?.items ?? []);
        this.feedPage.set(value?.page ?? page);
        this.feedTotalPages.set(value?.totalPages ?? 1);
      },
      error: error => this.error.set(this.#errors.getErrorMessage(error)),
    });
  }

  dispatch(): void {
    if (!this.isSuperAdmin()) {
      this.error.set('No tienes permisos para ejecutar el envio manual.');
      return;
    }
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(this.dispatchPayload || '{}') as Record<string, unknown>;
    } catch {
      this.error.set('Payload JSON invalido.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.#api.dispatchActivityNotifications(payload).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) return this.error.set(response.msg ?? 'Envio rechazado por backend.');
        this.dispatchResult.set(response.value ?? response.data ?? {});
        this.#alerts.displaySuccess('Envio ejecutado.');
        this.loadNotifications();
      },
      error: error => this.error.set(this.#errors.getErrorMessage(error)),
    });
  }

  openDeepLink(item: NotificationItem | ActivityFeedItem): void {
    const route = this.webRouteFor(item.deepLink ?? '', item);
    if (!route) {
      this.selected.set(item);
      return;
    }
    if ('id' in item && item.id && !item.isRead) this.markRead(item as NotificationItem);
    this.#router.navigateByUrl(route);
  }

  webRouteFor(deepLink: string, item: NotificationItem | ActivityFeedItem): string {
    const businessId = item.businessId ?? this.#context.activeBusinessId() ?? this.#session.getBusinessId();
    if (this.isSuperAdmin()) {
      if (item.businessId || /businesses/.test(deepLink)) return '/admin/businesses';
      if (item.eventId || /events/.test(deepLink)) return '/admin/events';
      if (item.productId || /products/.test(deepLink)) return '/admin/products';
      if (item.serviceId || /services/.test(deepLink)) return '/admin/services';
      if (item.promotionId || /promotions/.test(deepLink)) return '/admin/promotions';
      if (item.discountId || /discounts/.test(deepLink)) return '/admin/discounts';
      if (item.bookingId || /bookings/.test(deepLink)) return '/admin/bookings';
      if (item.ticketId || item.qrId || /tickets|qr/.test(deepLink)) return '/admin/qr-scanner';
      if (item.couponId || item.giftCardId || item.benefitId || item.rewardId || /coupons|gift|benefits|rewards/.test(deepLink)) return '/admin/non-financial';
      return '';
    }
    if (this.#session.isBusinessStaff()) {
      if (item.eventId || /events/.test(deepLink)) return '/staff/events';
      if (item.productId || /products/.test(deepLink)) return '/staff/products';
      if (item.serviceId || /services/.test(deepLink)) return '/staff/services';
      if (item.promotionId || /promotions/.test(deepLink)) return '/staff/promotions';
      if (item.discountId || /discounts/.test(deepLink)) return '/staff/discounts';
      if (item.bookingId || /bookings/.test(deepLink)) return '/staff/bookings';
      if (item.ticketId || item.qrId || /tickets|qr/.test(deepLink)) return '/staff/qr-scanner';
      if (item.couponId || item.giftCardId || item.benefitId || item.rewardId || /coupons|gift|benefits|rewards/.test(deepLink)) return '/staff/non-financial';
      return '';
    }
    if (!businessId) return '';
    const prefix = `/owner/businesses/${businessId}`;
    if (item.eventId || /events/.test(deepLink)) return `${prefix}/events`;
    if (item.productId || /products/.test(deepLink)) return `${prefix}/products`;
    if (item.serviceId || /services/.test(deepLink)) return `${prefix}/services`;
    if (item.promotionId || /promotions/.test(deepLink)) return `${prefix}/promotions`;
    if (item.discountId || /discounts/.test(deepLink)) return `${prefix}/discounts`;
    if (item.bookingId || /bookings/.test(deepLink)) return `${prefix}/bookings`;
    if (item.ticketId || item.qrId || /tickets|qr/.test(deepLink)) return `${prefix}/qr-scanner`;
    if (item.couponId || item.giftCardId || item.benefitId || item.rewardId || /coupons|gift|benefits|rewards/.test(deepLink)) return `${prefix}/non-financial`;
    return '';
  }

  relatedResource(item: NotificationItem | ActivityFeedItem): string {
    const pairs = [
      ['business', item.businessId], ['event', item.eventId], ['product', item.productId],
      ['service', item.serviceId], ['promotion', item.promotionId], ['discount', item.discountId],
      ['giftCard', item.giftCardId], ['benefit', item.benefitId], ['reward', item.rewardId],
      ['coupon', item.couponId], ['booking', item.bookingId], ['ticket', item.ticketId], ['qr', item.qrId],
    ];
    return pairs.filter(([, value]) => value !== undefined && value !== null).map(([label, value]) => `${label} #${value}`).join(' · ') || '-';
  }

  private matchesGroup(pref: NotificationPreference, values: string[]): boolean {
    const source = `${pref.category} ${pref.eventType}`.toLowerCase();
    return values.some(value => source.includes(value.toLowerCase()));
  }
}
