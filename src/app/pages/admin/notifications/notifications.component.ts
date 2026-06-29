import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import {
  AdminNotificationsService,
  ActivityFeedFilters,
  ActivityFeedItem,
  BroadcastPayload,
  NOTIFICATION_CATEGORIES,
  NotificationItem,
  NotificationListFilters,
  NotificationPreference,
  ScheduledNotification,
} from '../../../core/admin-api/admin-notifications.service';
import { NotificationBadgeService } from '../../../core/admin-api/notification-badge.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { AlertService } from '../../../services/alert.service';

type Tab = 'center' | 'preferences' | 'activity' | 'broadcast' | 'dispatch';

const CATEGORY_GROUPS: Array<{ title: string; match: string[] }> = [
  { title: 'Mensajes', match: ['Messages', 'message', 'chat'] },
  { title: 'Wallet', match: ['Wallet', 'wallet', 'recharge', 'transfer'] },
  { title: 'Pagos', match: ['Pagos', 'payment', 'pago', 'pay_for_me', 'nfc'] },
  { title: 'Reservas', match: ['Reservas', 'Booking', 'booking', 'reserva'] },
  { title: 'Delivery', match: ['Delivery', 'delivery', 'pedido', 'domicilio'] },
  { title: 'Eventos', match: ['Eventos', 'Event', 'event', 'ticket'] },
  { title: 'Promociones', match: ['Promociones', 'Promotion', 'promotion', 'discount'] },
  { title: 'Publicidad', match: ['ads', 'Ads', 'campaign', 'ads_campaign_published'] },
  { title: 'Bonos', match: ['bonus', 'Bonus', 'bonuses', 'bonus_claimed', 'bonus_redeemed', 'coupon'] },
  { title: 'Recompensas', match: ['Recompensas', 'Reward', 'reward', 'badge', 'points'] },
  { title: 'Seguridad', match: ['Seguridad', 'Security', 'security', 'kyc', 'fraud', 'login'] },
  { title: 'Sistema', match: ['Sistema', 'System', 'system', 'maintenance', 'version'] },
  { title: 'Descubrimiento', match: ['Discovery', 'new_business', 'nearby_activity'] },
  { title: 'Negocios', match: ['Business', 'business', 'approval', 'registration', 'pqr'] },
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
  #badges = inject(NotificationBadgeService);
  #session = inject(AdminSessionService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);
  #context = inject(BusinessContextService);
  #router = inject(Router);

  readonly categories = NOTIFICATION_CATEGORIES;

  activeTab = signal<Tab>('center');
  loading = signal(false);
  error = signal('');
  notifications = signal<NotificationItem[]>([]);
  preferences = signal<NotificationPreference[]>([]);
  feed = signal<ActivityFeedItem[]>([]);
  scheduled = signal<ScheduledNotification[]>([]);
  selected = signal<NotificationItem | ActivityFeedItem | null>(null);
  dispatchResult = signal<Record<string, unknown> | null>(null);
  broadcastResult = signal<Record<string, unknown> | null>(null);
  page = signal(1);
  totalPages = signal(1);
  feedPage = signal(1);
  feedTotalPages = signal(1);
  scheduledPage = signal(1);
  scheduledTotalPages = signal(1);

  listFilters: NotificationListFilters = {};
  filters: ActivityFeedFilters = {};
  dispatchPayload = '{\n  "type": "nearby_activity"\n}';

  broadcastForm: BroadcastPayload = {
    title: '',
    message: '',
    category: 'Sistema',
    priority: 'normal',
    roleIds: [],
    explicitUserIds: [],
    city: '',
    countryCode: '',
    scheduleAt: '',
    deepLink: '',
  };
  broadcastRoleIds = '';
  broadcastUserIds = '';

  isSuperAdmin = () => this.#session.isSuperAdmin();
  unreadCount = () => this.#badges.unreadTotal() || this.notifications().filter(item => !item.isRead).length;
  preferenceGroups = () => CATEGORY_GROUPS.map(group => ({
    title: group.title,
    items: this.preferences().filter(pref => this.matchesGroup(pref, group.match)),
  })).filter(group => group.items.length > 0);
  ungroupedPreferences = () => this.preferences().filter(pref => !CATEGORY_GROUPS.some(group => this.matchesGroup(pref, group.match)));

  ngOnInit(): void {
    this.#badges.refresh();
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
    if (tab === 'broadcast') this.loadScheduled();
  }

  applyListFilters(): void {
    this.loadNotifications(1);
  }

  clearListFilters(): void {
    this.listFilters = {};
    this.loadNotifications(1);
  }

  loadNotifications(page = this.page()): void {
    this.loading.set(true);
    this.error.set('');
    this.#api.listNotifications(page, 30, this.listFilters).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) return this.error.set(response.msg ?? 'No se pudieron cargar notificaciones.');
        const value = response.value ?? response.data;
        this.notifications.set(value?.items ?? []);
        this.page.set(value?.page ?? page);
        this.totalPages.set(value?.totalPages ?? 1);
        this.#badges.refresh();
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
        this.#badges.refresh();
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
        this.#badges.refresh();
        this.#alerts.displaySuccess('Todas marcadas como leidas.');
      },
      error: error => this.#alerts.displayError(this.#errors.getErrorMessage(error)),
    });
  }

  deleteOne(item: NotificationItem): void {
    if (!confirm('Eliminar esta notificacion?')) return;
    this.#api.deleteNotification(item.id).subscribe({
      next: response => {
        if (response.status === false) return this.#alerts.displayError(response.msg ?? 'No se pudo eliminar.');
        this.notifications.update(items => items.filter(current => current.id !== item.id));
        this.#badges.refresh();
        this.#alerts.displaySuccess('Notificacion eliminada.');
      },
      error: error => this.#alerts.displayError(this.#errors.getErrorMessage(error)),
    });
  }

  deleteAll(): void {
    if (!confirm('Eliminar todas las notificaciones? Esta accion no se puede deshacer.')) return;
    this.loading.set(true);
    this.#api.deleteAllNotifications().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) return this.#alerts.displayError(response.msg ?? 'No se pudieron eliminar.');
        this.notifications.set([]);
        this.#badges.refresh();
        this.#alerts.displaySuccess('Notificaciones eliminadas.');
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

  loadScheduled(page = this.scheduledPage()): void {
    if (!this.isSuperAdmin()) return;
    this.#api.listScheduled(page).subscribe({
      next: response => {
        if (response.status === false) return this.error.set(response.msg ?? 'No se pudieron cargar programadas.');
        const value = response.value ?? response.data;
        this.scheduled.set(value?.items ?? []);
        this.scheduledPage.set(value?.page ?? page);
        this.scheduledTotalPages.set(value?.totalPages ?? 1);
      },
      error: error => this.error.set(this.#errors.getErrorMessage(error)),
    });
  }

  cancelScheduled(item: ScheduledNotification): void {
    if (!confirm('Cancelar envio programado?')) return;
    this.#api.cancelScheduled(item.id).subscribe({
      next: response => {
        if (response.status === false) return this.#alerts.displayError(response.msg ?? 'No se pudo cancelar.');
        this.scheduled.update(items => items.filter(current => current.id !== item.id));
        this.#alerts.displaySuccess('Envio cancelado.');
      },
      error: error => this.#alerts.displayError(this.#errors.getErrorMessage(error)),
    });
  }

  sendBroadcast(): void {
    if (!this.isSuperAdmin()) {
      this.error.set('No tienes permisos para enviar broadcast.');
      return;
    }
    if (!this.broadcastForm.title.trim() || !this.broadcastForm.message.trim()) {
      this.error.set('Titulo y mensaje son obligatorios.');
      return;
    }
    const payload: BroadcastPayload = {
      ...this.broadcastForm,
      roleIds: this.parseIdList(this.broadcastRoleIds),
      explicitUserIds: this.parseIdList(this.broadcastUserIds),
    };
    if (!payload.roleIds?.length) delete payload.roleIds;
    if (!payload.explicitUserIds?.length) delete payload.explicitUserIds;
    if (!payload.city?.trim()) delete payload.city;
    if (!payload.countryCode?.trim()) delete payload.countryCode;
    if (!payload.scheduleAt?.trim()) delete payload.scheduleAt;
    if (!payload.deepLink?.trim()) delete payload.deepLink;

    this.loading.set(true);
    this.error.set('');
    this.#api.broadcast(payload).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) return this.error.set(response.msg ?? 'Broadcast rechazado.');
        this.broadcastResult.set(response.value ?? response.data ?? {});
        this.#alerts.displaySuccess(payload.scheduleAt ? 'Notificacion programada.' : 'Broadcast enviado.');
        this.loadScheduled();
        this.loadNotifications();
        this.#badges.refresh();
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
        this.#badges.refresh();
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

  formatDate(value?: string | null): string {
    if (!value) return '-';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
  }

  webRouteFor(deepLink: string, item: NotificationItem | ActivityFeedItem): string {
    const dl = deepLink.trim();
    if (dl.startsWith('/admin/') || dl.startsWith('/owner/') || dl.startsWith('/staff/')) return dl;

    const businessId = item.businessId ?? this.#context.activeBusinessId() ?? this.#session.getBusinessId();
    const type = `${item.type ?? ''} ${item.category ?? ''} ${dl}`.toLowerCase();

    if (this.isSuperAdmin()) {
      if (/approvals|aprobacion|pending_approval/.test(type)) return '/admin/approvals';
      if (/business-registration|solicitud|registration/.test(type)) return '/admin/business-registrations';
      if (/financial-audit|auditoria|wallet_recharge|nfc/.test(type)) return '/admin/financial-audit';
      if (/receipt|recibo/.test(type)) return '/admin/receipts';
      if (/financial-history|historial/.test(type)) return '/admin/financial-history';
      if (/pay-for-me|paga.?por.?mi/.test(type)) return '/admin/pay-for-me';
      if (/payment-approval|aprobacion.?pago/.test(type)) return '/admin/payment-approvals';
      if (/payment|pago|wallet|transfer|withdraw/.test(type)) return '/admin/payments';
      if (/chat|message|mensaje/.test(type)) return '/admin/chat';
      if (/delivery|domicilio|pedido/.test(type)) return '/admin/delivery';
      if (/profile|seguridad|security|password|login/.test(type)) return '/admin/profile';
      if (/audit|auditoria/.test(type)) return '/admin/audit';
      if (/user|usuario/.test(type)) return '/admin/users';
      if (item.businessId || /businesses/.test(dl)) return '/admin/businesses';
      if (item.eventId || /events/.test(dl)) return '/admin/events';
      if (item.productId || /products/.test(dl)) return '/admin/products';
      if (item.serviceId || /services/.test(dl)) return '/admin/services';
      if (item.promotionId || /promotions/.test(dl)) return '/admin/promotions';
      if (/ads|campaign|publicidad|ads_campaign_published/.test(type)) return '/admin/ads';
      if (/bonus|bono|coupon/.test(type)) return '/admin/bonuses';
      if (item.discountId || /discounts/.test(dl)) return '/admin/discounts';
      if (item.bookingId || /bookings/.test(dl)) return '/admin/bookings';
      if (item.ticketId || item.qrId || /tickets|qr/.test(dl)) return '/admin/qr-scanner';
      if (item.couponId || item.giftCardId || item.benefitId || item.rewardId || /coupons|gift|benefits|rewards/.test(dl)) return '/admin/non-financial';
      return '';
    }

    if (this.#session.isBusinessStaff()) {
      if (/payment|pago|nfc/.test(type)) return '/staff/payments';
      if (/nfc-charge|nfc/.test(type)) return '/staff/nfc-charge';
      if (/chat|message|mensaje/.test(type)) return '/staff/chat';
      if (/delivery|domicilio|pedido/.test(type)) return '/staff/delivery';
      if (/profile|seguridad|security/.test(type)) return '/staff/profile';
      if (item.eventId || /events/.test(dl)) return '/staff/events';
      if (item.productId || /products/.test(dl)) return '/staff/products';
      if (item.serviceId || /services/.test(dl)) return '/staff/services';
      if (item.promotionId || /promotions/.test(dl)) return '/staff/promotions';
      if (/ads|campaign|publicidad|ads_campaign_published/.test(type)) return '/staff/ads';
      if (/bonus|bono/.test(type)) return '/staff/bonuses';
      if (item.discountId || /discounts/.test(dl)) return '/staff/discounts';
      if (item.bookingId || /bookings/.test(dl)) return '/staff/bookings';
      if (item.ticketId || item.qrId || /tickets|qr/.test(dl)) return '/staff/qr-scanner';
      if (item.couponId || item.giftCardId || item.benefitId || item.rewardId || /coupons|gift|benefits|rewards/.test(dl)) return '/staff/non-financial';
      return '';
    }

    if (!businessId) return '';
    const prefix = `/owner/businesses/${businessId}`;
    if (/payment|pago|wallet/.test(type)) return `${prefix}/payments`;
    if (/nfc-charge|nfc/.test(type)) return `${prefix}/nfc-charge`;
    if (/chat|message|mensaje/.test(type)) return `${prefix}/chat`;
    if (/delivery|domicilio|pedido/.test(type)) return `${prefix}/delivery`;
    if (/profile|seguridad|security/.test(type)) return '/owner/profile';
    if (item.eventId || /events/.test(dl)) return `${prefix}/events`;
    if (item.productId || /products/.test(dl)) return `${prefix}/products`;
    if (item.serviceId || /services/.test(dl)) return `${prefix}/services`;
    if (item.promotionId || /promotions/.test(dl)) return `${prefix}/promotions`;
    if (/ads|campaign|publicidad|ads_campaign_published/.test(type)) return `${prefix}/ads`;
    if (/bonus|bono/.test(type)) return `${prefix}/bonuses`;
    if (item.discountId || /discounts/.test(dl)) return `${prefix}/discounts`;
    if (item.bookingId || /bookings/.test(dl)) return `${prefix}/bookings`;
    if (item.ticketId || item.qrId || /tickets|qr/.test(dl)) return `${prefix}/qr-scanner`;
    if (item.couponId || item.giftCardId || item.benefitId || item.rewardId || /coupons|gift|benefits|rewards/.test(dl)) return `${prefix}/non-financial`;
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

  private parseIdList(raw: string): number[] {
    return raw.split(/[,;\s]+/).map(part => Number(part.trim())).filter(id => Number.isFinite(id) && id > 0);
  }

  private matchesGroup(pref: NotificationPreference, values: string[]): boolean {
    const source = `${pref.category} ${pref.eventType}`.toLowerCase();
    return values.some(value => source.includes(value.toLowerCase()));
  }
}
