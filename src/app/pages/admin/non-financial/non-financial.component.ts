import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize, Observable } from 'rxjs';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessMembershipContextService } from '../../../core/admin-api/business-membership-context.service';
import { AdminApiErrorHandler } from '../../../core/admin-api/admin-api-error.handler';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ModuleRecord, NonFinancialModulesService } from '../../../core/admin-api/non-financial-modules.service';
import { AlertService } from '../../../services/alert.service';

type TabKey = 'reports' | 'kyc' | 'fraud' | 'qr' | 'events' | 'giftCards' | 'branches' | 'rewards' | 'coupons' | 'adsAnalytics' | 'notifications' | 'transport' | 'moderation';

interface TabConfig {
  key: TabKey;
  label: string;
  adminOnly?: boolean;
  businessOnly?: boolean;
}

const TABS: TabConfig[] = [
  { key: 'reports', label: 'Reportes', adminOnly: true },
  { key: 'kyc', label: 'KYC' },
  { key: 'fraud', label: 'Antifraude', adminOnly: true },
  { key: 'qr', label: 'QR' },
  { key: 'events', label: 'Tickets eventos' },
  { key: 'giftCards', label: 'Tarjetas regalo' },
  { key: 'branches', label: 'Sucursales', businessOnly: true },
  { key: 'rewards', label: 'Recompensas' },
  { key: 'coupons', label: 'Cupones' },
  { key: 'adsAnalytics', label: 'Analitica de anuncios' },
  { key: 'notifications', label: 'Notificaciones' },
  { key: 'transport', label: 'Transporte' },
  { key: 'moderation', label: 'Moderacion', adminOnly: true },
];

import { AdminQrService } from '../../../core/admin-api/admin-qr.service';
import { QrTypeDefinition } from '../../../core/admin-api/admin-qr.models';
import { extractQrPayloadFromRecord } from '../../../core/admin-api/admin-qr.util';
import { CiervoQrResultCardComponent } from '../../../shared/ciervo-qr-result-card/ciervo-qr-result-card.component';

@Component({
  selector: 'app-non-financial',
  standalone: true,
  imports: [CommonModule, FormsModule, CiervoQrResultCardComponent],
  templateUrl: './non-financial.component.html',
  styleUrl: './non-financial.component.scss',
})
export class NonFinancialComponent implements OnInit {
  #api = inject(NonFinancialModulesService);
  #qr = inject(AdminQrService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);
  #session = inject(AdminSessionService);
  #membershipContext = inject(BusinessMembershipContextService);
  #apiErrorHandler = inject(AdminApiErrorHandler);
  #context = inject(BusinessContextService);
  #route = inject(ActivatedRoute);

  activeTab = signal<TabKey>('reports');
  loading = signal(false);
  error = signal('');
  result = signal<unknown>(null);
  items = signal<ModuleRecord[]>([]);

  businessId = '';
  eventId = '';
  ticketId = '';
  qrId = '';
  giftCardId = '';
  rewardId = '';
  couponId = '';
  notificationId = '';
  adId = '';
  userId = '';
  alertId = '';
  moderationItemId = '';
  conversationId = '';
  messageId = '';
  reportType = 'overview';
  jsonPayload = '{}';
  qrRaw = '';
  qrTypes = signal<QrTypeDefinition[]>([]);
  selectedQrType = 'Generic';
  selectedListItem = signal<ModuleRecord | null>(null);
  query = '';
  reason = '';

  tabs = computed(() => TABS.filter(tab => {
    if (tab.adminOnly && !this.#session.isSuperAdmin()) return false;
    if (tab.businessOnly && !this.currentBusinessId()) return false;
    return true;
  }));

  isSuperAdmin = () => this.#session.isSuperAdmin();
  currentBusinessId = () => this.businessId || this.#context.activeBusinessId() || this.#session.getBusinessId();

  ngOnInit(): void {
    const routeBusinessId = this.#route.snapshot.paramMap.get('businessId') ?? '';
    if (routeBusinessId) this.#context.setSelectedBusinessId(routeBusinessId);
    this.businessId = routeBusinessId || this.#context.activeBusinessId() || this.#session.getBusinessId();
    const firstTab = this.tabs()[0]?.key ?? 'qr';
    this.activeTab.set(this.#session.isSuperAdmin() ? 'reports' : firstTab);
    this.loadDefault();
  }

  setTab(tab: TabKey): void {
    this.activeTab.set(tab);
    this.error.set('');
    this.result.set(null);
    this.items.set([]);
    this.selectedListItem.set(null);
    this.loadDefault();
  }

  loadDefault(): void {
    const tab = this.activeTab();
    if (tab === 'reports') this.run(() => this.#api.report(this.reportType));
    if (tab === 'kyc') this.run(() => this.isSuperAdmin() ? this.#api.pendingKyc() : this.#api.myKyc());
    if (tab === 'fraud') this.run(() => this.#api.fraudAlerts());
    if (tab === 'giftCards') this.run(() => this.#api.listGiftCards());
    if (tab === 'branches' && this.currentBusinessId()) this.run(() => this.#api.listBranches(this.currentBusinessId()));
    if (tab === 'rewards') this.run(() => this.#api.listRewards());
    if (tab === 'coupons') this.run(() => this.#api.listCoupons());
    if (tab === 'notifications') {
      this.run(() => this.isSuperAdmin() ? this.#api.listNotifications() : this.#api.getNotificationsPreferences());
    }
    if (tab === 'transport') this.run(() => this.#api.myTransportCards());
    if (tab === 'moderation') this.run(() => this.#api.pendingModeration());
    if (tab === 'qr') this.loadQrTypes();
  }

  loadQrTypes(): void {
    this.#qr.getTypes().subscribe({
      next: response => {
        const items = (response.value ?? response.data ?? []) as QrTypeDefinition[];
        this.qrTypes.set(Array.isArray(items) ? items : []);
        if (items.length && !items.some(item => item.type === this.selectedQrType)) {
          this.selectedQrType = String(items[0].type ?? 'Generic');
        }
      },
      error: () => this.qrTypes.set([]),
    });
  }

  resolveQrRaw(): void {
    const raw = this.qrRaw.trim();
    if (!raw) {
      this.error.set('Pega el texto escaneado para resolver.');
      return;
    }
    this.run(() => this.#qr.resolve(raw));
  }

  generateTypedQr(): void {
    const payload = this.parsePayload();
    if (!payload['type']) payload['type'] = this.selectedQrType;
    this.run(() => this.#qr.generate(payload));
  }

  resultRecord(): ModuleRecord | null {
    const value = this.result();
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    return value as ModuleRecord;
  }

  hasResultQr(): boolean {
    return !!extractQrPayloadFromRecord(this.resultRecord());
  }

  selectListItem(item: ModuleRecord): void {
    this.selectedListItem.set(item);
    this.result.set(item);
  }

  listItemHasQr(item: ModuleRecord): boolean {
    return !!extractQrPayloadFromRecord(item);
  }

  execute(action: string): void | boolean {
    try {
      const payload = this.parsePayload();
      const createResource = this.createResourceForAction(action);
      if (createResource && !this.#membershipContext.canCreateResource(createResource)) {
        this.#alerts.displayError(`No puedes crear más ${createResource} con tu plan actual.`);
        return false;
      }
      if (action === 'qr.generate') return this.generateTypedQr();
      if (action === 'qr.validate') return this.run(() => this.#qr.validate(this.qrRaw.trim() || String(payload['raw'] ?? payload['token'] ?? ''), payload));
      if (action === 'qr.redeem') return this.run(() => this.#qr.redeem(this.qrRaw.trim() || String(payload['raw'] ?? payload['token'] ?? ''), payload));
      if (action === 'qr.resolve') return this.resolveQrRaw();
      if (action === 'qr.get') return this.require(this.qrId, 'QR ID') && this.run(() => this.#qr.getById(this.qrId));
      if (action === 'tickets.list') return this.require(this.eventId, 'Evento') && this.run(() => this.#api.listEventTickets(this.eventId));
      if (action === 'tickets.create') return this.require(this.eventId, 'Evento') && this.run(() => this.#api.createEventTicket(this.eventId, payload));
      if (action === 'tickets.cancel') return this.require(this.eventId, 'Evento') && this.require(this.ticketId, 'Ticket') && this.run(() => this.#api.cancelEventTicket(this.eventId, this.ticketId));
      if (action === 'tickets.checkin') return this.require(this.eventId, 'Evento') && this.run(() => this.#api.checkinEvent(this.eventId, payload));
      if (action === 'tickets.validateQr') return this.require(this.eventId, 'Evento') && this.run(() => this.#api.validateEventTicketQr(this.eventId, payload));
      if (action === 'tickets.capacity') return this.require(this.eventId, 'Evento') && this.run(() => this.#api.eventCapacity(this.eventId));
      if (action === 'gift.create') return this.run(() => this.#api.createGiftCard(payload));
      if (action === 'gift.detail') return this.require(this.giftCardId, 'Tarjeta regalo') && this.run(() => this.#api.getGiftCard(this.giftCardId));
      if (action === 'gift.resend') return this.require(this.giftCardId, 'Tarjeta regalo') && this.run(() => this.#api.resendGiftCardPin(this.giftCardId));
      if (action === 'gift.validate') return this.run(() => this.#api.validateGiftCard(payload));
      if (action === 'gift.redeem') return this.run(() => this.#api.redeemGiftCard(payload));
      if (action === 'gift.history') return this.run(() => this.#api.giftCardHistory());
      if (action === 'branch.create') return this.requireBusiness() && this.run(() => this.#api.createBranch(this.currentBusinessId(), payload));
      if (action === 'benefit.list') return this.requireBusiness() && this.run(() => this.#api.listBenefits(this.currentBusinessId()));
      if (action === 'benefit.create') return this.requireBusiness() && this.run(() => this.#api.createBenefit(this.currentBusinessId(), payload));
      if (action === 'reward.create') return this.run(() => this.#api.createReward(payload));
      if (action === 'reward.update') return this.require(this.rewardId, 'Recompensa') && this.run(() => this.#api.updateReward(this.rewardId, payload));
      if (action === 'reward.delete') return this.require(this.rewardId, 'Recompensa') && confirm('Eliminar recompensa.') && this.run(() => this.#api.deleteReward(this.rewardId));
      if (action === 'reward.redeem') return this.require(this.rewardId, 'Recompensa') && this.run(() => this.#api.redeemReward(this.rewardId));
      if (action === 'reward.points') return this.run(() => this.#api.rewardPoints());
      if (action === 'reward.addPoints') return this.run(() => this.#api.addRewardPoints(payload));
      if (action === 'reward.history') return this.run(() => this.#api.rewardHistory());
      if (action === 'coupon.create') return this.run(() => this.#api.createCoupon(payload));
      if (action === 'coupon.redeem') return this.require(this.couponId, 'Cupon') && this.run(() => this.#api.redeemCoupon(this.couponId));
      if (action === 'ads.ad') return this.require(this.adId, 'Anuncio') && this.run(() => this.#api.adsAnalytics(this.adId));
      if (action === 'ads.business') return this.requireBusiness() && this.run(() => this.#api.businessAdsAnalytics(this.currentBusinessId()));
      if (action === 'ads.admin') return this.run(() => this.#api.adminAdsAnalytics());
      if (action === 'kyc.submit') return this.run(() => this.#api.submitKyc(payload));
      if (action === 'kyc.approve') return this.require(this.userId, 'KYC ID') && this.run(() => this.#api.approveKyc(this.userId));
      if (action === 'kyc.reject') return this.require(this.userId, 'KYC ID') && this.run(() => this.#api.rejectKyc(this.userId, this.reason || 'Rechazado desde panel'));
      if (action === 'fraud.score') return this.require(this.userId, 'Usuario') && this.run(() => this.#api.riskScore(this.userId));
      if (action === 'fraud.resolve') return this.require(this.alertId, 'Alerta') && this.run(() => this.#api.resolveFraudAlert(this.alertId));
      if (action === 'fraud.block') return this.require(this.userId, 'Usuario') && this.run(() => this.#api.riskBlock(this.userId, this.reason || 'Bloqueo preventivo'));
      if (action === 'fraud.unblock') return this.require(this.userId, 'Usuario') && this.run(() => this.#api.riskUnblock(this.userId));
      if (action === 'report') return this.run(() => this.#api.report(this.reportType));
      if (action === 'moderation.approve') return this.require(this.moderationItemId, 'Item') && this.run(() => this.#api.approveModeration(this.moderationItemId));
      if (action === 'moderation.reject') return this.require(this.moderationItemId, 'Item') && this.run(() => this.#api.rejectModeration(this.moderationItemId, this.reason || 'Rechazado desde panel'));
      if (action === 'chat.search') return this.require(this.conversationId, 'Conversacion') && this.run(() => this.#api.searchChat(this.conversationId, this.query));
      if (action === 'chat.moderate') return this.require(this.messageId, 'Mensaje') && this.run(() => this.#api.moderateChatMessage(this.messageId, payload));
      if (action === 'notifications.save') return this.run(() => this.#api.updateNotificationsPreferences(payload));
      if (action === 'notifications.preferences') return this.run(() => this.#api.getNotificationsPreferences());
      if (action === 'notifications.list') return this.run(() => this.#api.listNotifications());
      if (action === 'notifications.read') return this.require(this.notificationId, 'Notificacion') && this.run(() => this.#api.readNotification(this.notificationId));
      if (action === 'notifications.readAll') return this.run(() => this.#api.readAllNotifications());
      if (action === 'notifications.templates') return this.run(() => this.#api.listNotificationTemplates());
      if (action === 'notifications.templateCreate') return this.run(() => this.#api.createNotificationTemplate(payload));
      if (action === 'transport.create') return this.run(() => this.#api.createTransportCard(payload));
      if (action === 'transport.validate') return this.run(() => this.#api.validateTransport(payload));
      if (action === 'transport.discounts') return this.run(() => this.#api.transportDiscounts());
    } catch (error) {
      this.error.set(error instanceof Error ? error.message : 'Payload JSON invalido.');
    }
  }

  setExample(example: ModuleRecord): void {
    this.jsonPayload = JSON.stringify(example, null, 2);
  }

  valueText(value: unknown): string {
    if (value === undefined || value === null || value === '') return '-';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }

  keys(item: ModuleRecord): string[] {
    return Object.keys(item).slice(0, 6);
  }

  private run(factory: () => Observable<{ status?: boolean; success?: boolean; msg?: string; message?: string; value?: unknown; data?: unknown }>): void {
    this.loading.set(true);
    this.error.set('');
    factory().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: (response: { status?: boolean; success?: boolean; msg?: string; message?: string; value?: unknown; data?: unknown }) => {
        if (response.status === false || response.success === false) {
          this.error.set(response.msg ?? response.message ?? 'El backend rechazo la operacion.');
          return;
        }
        const value = response.value ?? response.data ?? response;
        this.result.set(value);
        this.items.set(this.extractItems(value));
        this.#alerts.displaySuccess(response.msg ?? 'Operacion completada.');
      },
      error: (error: unknown) => {
        this.error.set(this.#errors.getErrorMessage(error));
        this.#apiErrorHandler.fail(error);
      },
    });
  }

  private createResourceForAction(action: string): string | null {
    const map: Record<string, string> = {
      'gift.create': 'giftcards',
      'branch.create': 'branches',
      'reward.create': 'rewards',
      'coupon.create': 'coupons',
    };
    return map[action] ?? null;
  }

  private parsePayload(): ModuleRecord {
    const trimmed = this.jsonPayload.trim();
    if (!trimmed) return {};
    const parsed = JSON.parse(trimmed) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('El payload debe ser un objeto JSON.');
    return parsed as ModuleRecord;
  }

  private extractItems(value: unknown): ModuleRecord[] {
    if (Array.isArray(value)) return value as ModuleRecord[];
    if (value && typeof value === 'object' && Array.isArray((value as { items?: unknown[] }).items)) return (value as { items: ModuleRecord[] }).items;
    return [];
  }

  private require(value: string, label: string): boolean {
    if (value.trim()) return true;
    this.error.set(`${label} es requerido.`);
    return false;
  }

  private requireBusiness(): boolean {
    if (this.currentBusinessId()) return true;
    this.error.set('Selecciona un negocio para esta accion.');
    return false;
  }
}
