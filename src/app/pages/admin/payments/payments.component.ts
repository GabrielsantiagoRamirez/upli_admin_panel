import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminPaymentsService } from '../../../core/admin-api/admin-payments.service';
import { AdminFinancialService } from '../../../core/admin-api/admin-financial.service';
import { PaymentTransactionRow, WalletTransactionRow } from '../../../core/admin-api/admin-financial.models';
import {
  AdminWalletCard,
  ExchangeRateRow,
  ExchangeRatesResponse,
  PaymentChannelPreset,
  PaymentIntent,
  PaymentListFilters,
  PaymentRefund,
  PaymentSummary,
  PaymentWebhookEvent,
} from '../../../core/admin-api/admin-payments.models';
import {
  PAYMENT_STATUS_OPTIONS,
  PAYMENT_TYPE_OPTIONS,
  paymentStatusClass,
  paymentStatusLabel,
} from '../../../core/admin-api/payment-status.util';
import {
  exportPaymentsCsv,
  matchesPaymentChannel,
  PAYMENT_CHANNEL_OPTIONS,
  paymentChannelLabel,
} from '../../../core/admin-api/payment-channel.util';
import { extractSecureShipmentPublicId } from '../../../core/admin-api/secure-shipment-status.util';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { AlertService } from '../../../services/alert.service';
import { formatBusinessEntity, formatUserEntity } from '../../../core/admin-api/admin-entity-display.util';
import { AdminQrService } from '../../../core/admin-api/admin-qr.service';
import { QrStandardResponse } from '../../../core/admin-api/admin-qr.models';
import { CiervoQrResultCardComponent } from '../../../shared/ciervo-qr-result-card/ciervo-qr-result-card.component';

type SuperAdminTab = 'payments' | 'summary' | 'webhooks' | 'exchange-rates' | 'wallet' | 'transactions' | 'wallet-movements';
type BusinessTab = 'payments' | 'summary';

@Component({
  selector: 'app-admin-payments',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, CiervoQrResultCardComponent],
  templateUrl: './payments.component.html',
  styleUrl: './payments.component.scss',
})
export class AdminPaymentsComponent implements OnInit, OnDestroy {
  #paymentsService = inject(AdminPaymentsService);
  #qrService = inject(AdminQrService);
  #financialService = inject(AdminFinancialService);
  #sessionService = inject(AdminSessionService);
  #businessContext = inject(BusinessContextService);
  #apiErrorService = inject(ApiErrorService);
  #alerts = inject(AlertService);
  #route = inject(ActivatedRoute);

  superTab = signal<SuperAdminTab>('payments');
  businessTab = signal<BusinessTab>('payments');
  loading = signal(false);
  actionLoading = signal(false);
  error = signal('');
  items = signal<PaymentIntent[]>([]);
  webhookEvents = signal<PaymentWebhookEvent[]>([]);
  walletCards = signal<AdminWalletCard[]>([]);
  walletMovements = signal<WalletTransactionRow[]>([]);
  paymentTransactions = signal<PaymentTransactionRow[]>([]);
  summary = signal<PaymentSummary | null>(null);
  exchangeRates = signal<ExchangeRatesResponse | null>(null);
  selectedIntent = signal<PaymentIntent | null>(null);
  totalPages = signal(1);

  statusOptions = PAYMENT_STATUS_OPTIONS;
  typeOptions = PAYMENT_TYPE_OPTIONS;
  channelOptions = PAYMENT_CHANNEL_OPTIONS;
  paymentStatusLabel = paymentStatusLabel;
  paymentStatusClass = paymentStatusClass;
  paymentChannelLabel = paymentChannelLabel;
  secureShipmentPublicId = (intent: PaymentIntent | null) =>
    intent ? extractSecureShipmentPublicId(intent) : null;
  readonly userDisplay = formatUserEntity;
  readonly businessDisplay = formatBusinessEntity;

  channelPreset = signal<PaymentChannelPreset>('all');
  refunds = signal<PaymentRefund[]>([]);
  refundAmount = '';
  refundReason = '';

  filters: PaymentListFilters = {
    page: 1,
    pageSize: 20,
    status: '',
    type: '',
    userId: '',
    businessId: '',
    businessCiervoId: '',
    userCiervoId: '',
    providerPaymentId: '',
    externalReference: '',
    processed: '',
    fromDate: '',
    toDate: '',
  };

  webhookFilters = { processed: '', externalReference: '' };

  reconcileProviderPaymentId = '';
  syncProviderPaymentId = '';
  merchantQrAmount = 0;
  merchantQrResult = signal<QrStandardResponse | null>(null);

  isSuperAdmin = () => this.#sessionService.isSuperAdmin();
  isStaff = () => this.#sessionService.isBusinessStaff();
  canViewPayments = () =>
    this.isSuperAdmin() || this.#sessionService.isBusinessOwner() || this.#sessionService.hasPermission('payments.view');

  generateMerchantQr(): void {
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId) {
      this.#alerts.displayError('Selecciona un negocio para generar QR de mostrador.');
      return;
    }
    this.actionLoading.set(true);
    this.merchantQrResult.set(null);
    const payload: Record<string, unknown> = {};
    if (this.merchantQrAmount > 0) payload['amount'] = this.merchantQrAmount;
    this.#qrService.createBusinessPaymentQr(businessId, payload).subscribe({
      next: response => {
        this.actionLoading.set(false);
        if (response.status === false || response.success === false) {
          this.#alerts.displayError(response.msg ?? response.message ?? 'No se pudo generar el QR de pago.');
          return;
        }
        this.merchantQrResult.set((response.value ?? response.data ?? null) as QrStandardResponse | null);
        this.#alerts.displaySuccess(response.msg ?? 'QR de mostrador generado.');
      },
      error: err => {
        this.actionLoading.set(false);
        this.#alerts.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  ngOnInit(): void {
    const businessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#businessContext.activeBusinessId();
    if (businessId && !this.isSuperAdmin()) {
      this.#businessContext.setSelectedBusinessId(businessId);
    }
    if (!this.canViewPayments()) {
      this.error.set('No tienes permiso para ver pagos (payments.view).');
      return;
    }
    this.load();
  }

  ngOnDestroy(): void {}

  setSuperTab(tab: SuperAdminTab): void {
    this.superTab.set(tab);
    this.filters.page = 1;
    this.selectedIntent.set(null);
    this.refunds.set([]);
    this.load();
  }

  setChannelPreset(preset: PaymentChannelPreset): void {
    this.channelPreset.set(preset);
    if (preset === 'secure_shipment') {
      this.filters.type = 'secure_shipment';
      this.filters.externalReference = '';
    } else {
      if (this.filters.type === 'secure_shipment') this.filters.type = '';
      this.filters.externalReference = preset === 'qr' ? 'merchant-qr'
        : preset === 'vakupli' ? 'vakupli'
        : preset === 'kids' ? 'kids-'
        : preset === 'nfc' ? 'nfc'
        : '';
    }
    this.filters.page = 1;
    this.load();
  }

  exportCsv(): void {
    exportPaymentsCsv(this.filteredItems(), `pagos-ciervo-${new Date().toISOString().slice(0, 10)}.csv`);
  }

  filteredItems(): PaymentIntent[] {
    return this.items().filter(item => matchesPaymentChannel(item, this.channelPreset()));
  }

  setBusinessTab(tab: BusinessTab): void {
    this.businessTab.set(tab);
    this.filters.page = 1;
    this.selectedIntent.set(null);
    this.load();
  }

  load(page = this.filters.page): void {
    if (!this.canViewPayments()) return;
    this.filters.page = page;
    const businessId = this.#businessContext.activeBusinessId();

    if (!this.isSuperAdmin() && !businessId) {
      this.error.set('Selecciona un negocio para consultar pagos.');
      return;
    }

    this.loading.set(true);
    this.error.set('');

    if (this.isSuperAdmin()) {
      this.loadSuperAdmin();
      return;
    }
    this.loadBusiness(businessId);
  }

  openDetail(intent: PaymentIntent): void {
    const id = intent.paymentIntentId ?? intent.id;
    if (!id) return;
    const businessId = this.#businessContext.activeBusinessId();
    this.actionLoading.set(true);
    const request$ = this.isSuperAdmin()
      ? this.#paymentsService.getAdminPayment(id)
      : this.#paymentsService.getBusinessPayment(businessId, id);

    request$.subscribe({
      next: response => {
        this.actionLoading.set(false);
        if (response.status === false || response.success === false) {
          this.#alerts.displayError(response.message ?? response.msg ?? 'No se pudo cargar el detalle.');
          return;
        }
        this.selectedIntent.set((response.value ?? response.data ?? intent) as PaymentIntent);
        this.reconcileProviderPaymentId = String(this.selectedIntent()?.providerPaymentId ?? '');
        this.syncProviderPaymentId = this.reconcileProviderPaymentId;
        this.loadRefunds(id);
      },
      error: err => {
        this.actionLoading.set(false);
        this.#alerts.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  closeDetail(): void {
    this.selectedIntent.set(null);
    this.refunds.set([]);
  }

  loadRefunds(paymentIntentId: string | number): void {
    this.#paymentsService.getPaymentRefunds(paymentIntentId).subscribe({
      next: response => {
        if (response.status === false) {
          this.refunds.set([]);
          return;
        }
        const data = response.value ?? response.data ?? [];
        this.refunds.set(Array.isArray(data) ? data : []);
      },
      error: () => this.refunds.set([]),
    });
  }

  submitRefund(): void {
    const intent = this.selectedIntent();
    const id = intent?.paymentIntentId ?? intent?.id;
    const reason = this.refundReason.trim();
    if (!id || !reason) {
      this.#alerts.displayError('Indica motivo de reembolso.');
      return;
    }
    this.actionLoading.set(true);
    const payload = {
      reason,
      idempotencyKey: crypto.randomUUID(),
      ...(this.refundAmount.trim() ? { amount: Number(this.refundAmount) } : {}),
    };
    this.#paymentsService.createRefund(id, payload).subscribe({
      next: response => {
        this.actionLoading.set(false);
        if (response.status === false || response.success === false) {
          this.#alerts.displayError(response.message ?? response.msg ?? 'No se pudo crear el reembolso.');
          return;
        }
        this.#alerts.displaySuccess('Reembolso registrado.');
        this.refundAmount = '';
        this.refundReason = '';
        this.loadRefunds(id);
        this.openDetail({ paymentIntentId: id });
      },
      error: err => {
        this.actionLoading.set(false);
        this.#alerts.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  syncProvider(): void {
    const intent = this.selectedIntent();
    const id = intent?.paymentIntentId ?? intent?.id;
    if (!id || !this.syncProviderPaymentId.trim()) {
      this.#alerts.displayError('Indica providerPaymentId.');
      return;
    }
    this.actionLoading.set(true);
    this.#paymentsService.syncProviderPayment(id, this.syncProviderPaymentId.trim()).subscribe({
      next: response => this.afterAdminAction(response, 'Sincronización enviada.'),
      error: err => {
        this.actionLoading.set(false);
        this.#alerts.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  reconcilePayment(): void {
    const intent = this.selectedIntent();
    const id = intent?.paymentIntentId ?? intent?.id;
    if (!id || !this.reconcileProviderPaymentId.trim()) {
      this.#alerts.displayError('Indica providerPaymentId.');
      return;
    }
    this.actionLoading.set(true);
    this.#paymentsService.reconcilePayment(id, this.reconcileProviderPaymentId.trim()).subscribe({
      next: response => this.afterAdminAction(response, 'Conciliación enviada.'),
      error: err => {
        this.actionLoading.set(false);
        this.#alerts.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  reprocessWebhook(event: PaymentWebhookEvent): void {
    const eventId = event.eventId ?? event.id;
    if (!eventId) return;
    this.actionLoading.set(true);
    this.#paymentsService.reprocessWebhookEvent(eventId).subscribe({
      next: response => {
        this.actionLoading.set(false);
        if (response.status === false || response.success === false) {
          this.#alerts.displayError(response.message ?? response.msg ?? 'No se pudo reprocesar.');
          return;
        }
        this.#alerts.displaySuccess('Evento en cola de reproceso.');
        this.load();
      },
      error: err => {
        this.actionLoading.set(false);
        this.#alerts.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  refreshExchangeRates(): void {
    this.actionLoading.set(true);
    this.#paymentsService.refreshExchangeRates().subscribe({
      next: response => {
        this.actionLoading.set(false);
        if (response.status === false || response.success === false) {
          this.#alerts.displayError(response.message ?? response.msg ?? 'No se pudieron refrescar las tasas.');
          return;
        }
        this.exchangeRates.set((response.value ?? response.data ?? null) as ExchangeRatesResponse | null);
        this.#alerts.displaySuccess('Tasas actualizadas desde el proveedor.');
      },
      error: err => {
        this.actionLoading.set(false);
        this.#alerts.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  intentId(item: PaymentIntent): string | number {
    return item.paymentIntentId ?? item.id ?? '';
  }

  summaryEntries(): Array<{ key: string; value: unknown }> {
    const data = this.summary();
    if (!data) return [];
    return Object.entries(data)
      .filter(([, value]) => value !== null && value !== undefined && typeof value !== 'object')
      .map(([key, value]) => ({ key, value }));
  }

  summaryCountEntries(mapKey: 'countByStatus' | 'countByType'): Array<{ key: string; value: number }> {
    const map = this.summary()?.[mapKey];
    if (!map || typeof map !== 'object') return [];
    return Object.entries(map as Record<string, number>).map(([key, value]) => ({ key, value: Number(value) }));
  }

  exchangeRateRows(): ExchangeRateRow[] {
    return this.exchangeRates()?.rates ?? [];
  }

  webhookEventId(event: PaymentWebhookEvent): string | number {
    return event.eventId ?? event.id ?? '';
  }

  private loadSuperAdmin(): void {
    const tab = this.superTab();
    let request$;
    if (tab === 'wallet') {
      request$ = this.#paymentsService.getAdminWalletCards(this.filters);
    } else if (tab === 'wallet-movements') {
      request$ = this.#financialService.getWalletTransactions(this.filters);
    } else if (tab === 'transactions') {
      request$ = this.#financialService.getPaymentTransactions(this.filters);
    } else if (tab === 'summary') {
      request$ = this.#paymentsService.getAdminPaymentsSummary(this.filters);
    } else if (tab === 'webhooks') {
      const webhookParams = { ...this.filters, ...this.webhookFilters };
      request$ = this.#paymentsService.getAdminWebhookEvents(webhookParams);
    } else if (tab === 'exchange-rates') {
      request$ = this.#paymentsService.getExchangeRates();
    } else {
      request$ = this.#paymentsService.getAdminPayments(this.filters);
    }

    request$.subscribe({
      next: response => this.handleSuperAdminResponse(tab, response),
      error: err => this.handleError(err),
    });
  }

  private loadBusiness(businessId: string): void {
    const tab = this.businessTab();
    const request$ =
      tab === 'summary'
        ? this.#paymentsService.getBusinessPaymentsSummary(businessId, this.filters)
        : this.#paymentsService.getBusinessPayments(businessId, this.filters);

    request$.subscribe({
      next: response => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.error.set(response.message ?? response.msg ?? 'No hay pagos para mostrar.');
          this.items.set([]);
          this.summary.set(null);
          return;
        }
        if (tab === 'summary') {
          this.summary.set((response.value ?? response.data ?? null) as PaymentSummary | null);
          this.items.set([]);
          return;
        }
        this.summary.set(null);
        this.items.set(this.extractIntents(response));
        this.totalPages.set(this.extractTotalPages(response));
      },
      error: err => this.handleError(err),
    });
  }

  private handleSuperAdminResponse(tab: SuperAdminTab, response: ApiResponse<unknown>): void {
    this.loading.set(false);
    if (response.status === false || response.success === false) {
      this.error.set(response.message ?? response.msg ?? 'No hay datos para mostrar.');
      this.items.set([]);
      this.walletCards.set([]);
      this.walletMovements.set([]);
      this.paymentTransactions.set([]);
      this.webhookEvents.set([]);
      this.summary.set(null);
      this.exchangeRates.set(null);
      return;
    }

    if (tab === 'wallet') {
      this.walletCards.set(this.extractWalletCards(response));
      this.walletMovements.set([]);
      this.paymentTransactions.set([]);
      this.items.set([]);
      this.webhookEvents.set([]);
      this.summary.set(null);
      this.exchangeRates.set(null);
      this.totalPages.set(1);
      return;
    }

    if (tab === 'wallet-movements') {
      this.walletMovements.set(this.extractGenericRows<WalletTransactionRow>(response));
      this.walletCards.set([]);
      this.paymentTransactions.set([]);
      this.items.set([]);
      this.webhookEvents.set([]);
      this.summary.set(null);
      this.exchangeRates.set(null);
      this.totalPages.set(this.extractTotalPages(response));
      return;
    }

    if (tab === 'transactions') {
      this.paymentTransactions.set(this.extractGenericRows<PaymentTransactionRow>(response));
      this.walletCards.set([]);
      this.walletMovements.set([]);
      this.items.set([]);
      this.webhookEvents.set([]);
      this.summary.set(null);
      this.exchangeRates.set(null);
      this.totalPages.set(this.extractTotalPages(response));
      return;
    }

    if (tab === 'summary') {
      this.summary.set((response.value ?? response.data ?? null) as PaymentSummary | null);
      this.items.set([]);
      this.walletCards.set([]);
      this.walletMovements.set([]);
      this.paymentTransactions.set([]);
      this.webhookEvents.set([]);
      this.exchangeRates.set(null);
      return;
    }

    if (tab === 'webhooks') {
      this.webhookEvents.set(this.extractWebhooks(response).filter(ev => this.matchesWebhookFilters(ev)));
      this.items.set([]);
      this.walletCards.set([]);
      this.summary.set(null);
      this.exchangeRates.set(null);
      this.totalPages.set(this.extractTotalPages(response));
      return;
    }

    if (tab === 'exchange-rates') {
      this.exchangeRates.set((response.value ?? response.data ?? null) as ExchangeRatesResponse | null);
      this.items.set([]);
      this.walletCards.set([]);
      this.walletMovements.set([]);
      this.paymentTransactions.set([]);
      this.webhookEvents.set([]);
      this.summary.set(null);
      this.totalPages.set(1);
      return;
    }

    this.walletCards.set([]);
    this.webhookEvents.set([]);
    this.summary.set(null);
    this.exchangeRates.set(null);
    this.items.set(this.extractIntents(response).filter(item => matchesPaymentChannel(item, this.channelPreset())));
    this.totalPages.set(this.extractTotalPages(response));
  }

  private afterAdminAction(response: ApiResponse<unknown>, message: string): void {
    this.actionLoading.set(false);
    if (response.status === false || response.success === false) {
      this.#alerts.displayError(response.message ?? response.msg ?? 'No se pudo completar la acción.');
      return;
    }
    this.#alerts.displaySuccess(message);
    const id = this.selectedIntent()?.paymentIntentId ?? this.selectedIntent()?.id;
    if (id) this.openDetail({ paymentIntentId: id });
    this.load();
  }

  private handleError(err: unknown): void {
    this.loading.set(false);
    this.error.set(this.#apiErrorService.getErrorMessage(err));
  }

  webhookStatus(event: PaymentWebhookEvent): string {
    return String(event.processingStatus ?? event.status ?? '-');
  }

  private matchesWebhookFilters(event: PaymentWebhookEvent): boolean {
    const refPattern = this.webhookFilters.externalReference.trim().toLowerCase();
    if (refPattern && !String(event.externalReference ?? event.providerPaymentId ?? '').toLowerCase().includes(refPattern)) {
      return false;
    }
    const processed = this.webhookFilters.processed;
    if (processed === 'true' && !event.processed && !event.processedAt) return false;
    if (processed === 'false' && (event.processed || event.processedAt)) return false;
    return true;
  }

  private extractIntents(response: ApiResponse<unknown>): PaymentIntent[] {
    const data = response.value ?? response.data ?? [];
    if (Array.isArray(data)) return data as PaymentIntent[];
    if (data && typeof data === 'object') {
      const record = data as Record<string, unknown>;
      const array = record['items'] ?? record['records'] ?? record['results'];
      if (Array.isArray(array)) return array as PaymentIntent[];
    }
    return [];
  }

  private extractWebhooks(response: ApiResponse<unknown>): PaymentWebhookEvent[] {
    const data = response.value ?? response.data ?? [];
    if (Array.isArray(data)) return data as PaymentWebhookEvent[];
    if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown[] }).items)) {
      return (data as { items: PaymentWebhookEvent[] }).items;
    }
    return [];
  }

  private extractGenericRows<T>(response: ApiResponse<unknown>): T[] {
    const data = response.value ?? response.data ?? [];
    if (Array.isArray(data)) return data as T[];
    if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown[] }).items)) {
      return (data as { items: T[] }).items;
    }
    return [];
  }

  private extractWalletCards(response: ApiResponse<unknown>): AdminWalletCard[] {
    const data = response.value ?? response.data ?? [];
    if (Array.isArray(data)) return data as AdminWalletCard[];
    if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown[] }).items)) {
      return (data as { items: AdminWalletCard[] }).items;
    }
    return [];
  }

  private extractTotalPages(response: ApiResponse<unknown>): number {
    const data = response.value ?? response.data;
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      const pages = Number((data as { totalPages?: number }).totalPages ?? 1);
      return pages > 0 ? pages : 1;
    }
    return 1;
  }
}
