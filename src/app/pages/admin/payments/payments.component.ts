import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AdminPaymentsService } from '../../../core/admin-api/admin-payments.service';
import { AdminFinancialService } from '../../../core/admin-api/admin-financial.service';
import { PaymentTransactionRow, WalletTransactionRow } from '../../../core/admin-api/admin-financial.models';
import {
  AdminWalletCard,
  ExchangeRateRow,
  ExchangeRatesResponse,
  PaymentIntent,
  PaymentListFilters,
  PaymentSummary,
  PaymentWebhookEvent,
} from '../../../core/admin-api/admin-payments.models';
import {
  PAYMENT_STATUS_OPTIONS,
  PAYMENT_TYPE_OPTIONS,
  paymentStatusClass,
  paymentStatusLabel,
} from '../../../core/admin-api/payment-status.util';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { AlertService } from '../../../services/alert.service';

type SuperAdminTab = 'payments' | 'summary' | 'webhooks' | 'exchange-rates' | 'wallet' | 'transactions' | 'wallet-movements';
type BusinessTab = 'payments' | 'summary';

@Component({
  selector: 'app-admin-payments',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './payments.component.html',
  styleUrl: './payments.component.scss',
})
export class AdminPaymentsComponent implements OnInit, OnDestroy {
  #paymentsService = inject(AdminPaymentsService);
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
  paymentStatusLabel = paymentStatusLabel;
  paymentStatusClass = paymentStatusClass;

  filters: PaymentListFilters = {
    page: 1,
    pageSize: 20,
    status: '',
    type: '',
    userId: '',
    businessId: '',
    providerPaymentId: '',
    fromDate: '',
    toDate: '',
  };

  reconcileProviderPaymentId = '';
  syncProviderPaymentId = '';

  isSuperAdmin = () => this.#sessionService.isSuperAdmin();
  isStaff = () => this.#sessionService.isBusinessStaff();
  canViewPayments = () =>
    this.isSuperAdmin() || this.#sessionService.isBusinessOwner() || this.#sessionService.hasPermission('payments.view');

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
    this.load();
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
      },
      error: err => {
        this.actionLoading.set(false);
        this.#alerts.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  closeDetail(): void {
    this.selectedIntent.set(null);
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
      request$ = this.#paymentsService.getAdminWebhookEvents(this.filters);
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
      this.webhookEvents.set(this.extractWebhooks(response));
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
    this.items.set(this.extractIntents(response));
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
