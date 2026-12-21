import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { BusinessLoyaltyService } from '../../../core/admin-api/business-loyalty.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import {
  CAMPAIGN_STATUS_OPTIONS,
  LOYALTY_COUNTRY_OPTIONS,
  LoyaltyAccess,
  LoyaltyAuditEntry,
  LoyaltyCampaign,
  LoyaltyCheckoutQuote,
  LoyaltyCountryCode,
  LoyaltyCustomer,
  LoyaltyDashboard,
  emptyBusinessCampaign,
} from '../../../core/admin-api/loyalty.models';
import {
  extractLoyaltyItems,
  jsonDiffKeys,
  loyaltyErrorHint,
  readApiFieldError,
} from '../../../core/admin-api/loyalty.util';
import { LoyaltyRealtimeService } from '../../../core/admin-api/loyalty-realtime.service';
import { AlertService } from '../../../services/alert.service';

type BizTab = 'dashboard' | 'settings' | 'campaigns' | 'customers' | 'checkout' | 'ledger' | 'audit' | 'reports' | 'staff';

@Component({
  selector: 'app-loyalty-business',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './loyalty-business.component.html',
  styleUrl: './loyalty-business.component.scss',
})
export class LoyaltyBusinessComponent implements OnInit, OnDestroy {
  #api = inject(BusinessLoyaltyService);
  #context = inject(BusinessContextService);
  #session = inject(AdminSessionService);
  #realtime = inject(LoyaltyRealtimeService);
  #route = inject(ActivatedRoute);
  #alerts = inject(AlertService);

  tab = signal<BizTab>('dashboard');
  loading = signal(false);
  error = signal('');
  fieldErrors = signal<Record<string, string>>({});

  country = signal<LoyaltyCountryCode>('');
  countryOptions = LOYALTY_COUNTRY_OPTIONS;
  statusOptions = CAMPAIGN_STATUS_OPTIONS;

  access = signal<LoyaltyAccess | null>(null);
  dashboard = signal<LoyaltyDashboard | null>(null);
  cashback: Record<string, unknown> = { isActive: false, percent: 5, reason: '' };
  points: Record<string, unknown> = { isActive: false, spendAmount: 1000, pointsPerSpend: 1 };
  campaigns = signal<LoyaltyCampaign[]>([]);
  customers = signal<LoyaltyCustomer[]>([]);
  ledger = signal<unknown[]>([]);
  audit = signal<LoyaltyAuditEntry[]>([]);
  reports = signal<Record<string, unknown> | null>(null);
  staff = signal<unknown[]>([]);

  draft = signal<Record<string, unknown>>(emptyBusinessCampaign());
  selectedCampaignId = signal<number | null>(null);
  preview = signal<unknown>(null);
  previewWarnings = signal<string[]>([]);

  campaignFilters = { page: 1, status: '' };
  customerSearch = '';
  dateFrom = '';
  dateTo = '';

  checkoutBody: Record<string, unknown> = {
    branchId: 0,
    handle: '',
    paymentMethodCode: 'wallet',
    channel: 'in_store',
    lines: [{ productId: 0, name: 'Venta', qty: 1, amount: 0, tags: [] }],
    cashbackToUse: 0,
    confirmToken: '',
  };
  quote = signal<LoyaltyCheckoutQuote | null>(null);
  idempotencyKey = '';

  businessId = signal('');

  ngOnInit(): void {
    const id =
      this.#route.snapshot.paramMap.get('businessId') ??
      this.#context.activeBusinessId() ??
      '';
    if (id) this.#context.setSelectedBusinessId(id);
    this.businessId.set(id);
    if (!id) {
      this.error.set('Selecciona un negocio.');
      return;
    }
    this.#api.getAccess(id, this.country()).subscribe({
      next: res => {
        this.access.set((res.value ?? res.data ?? null) as LoyaltyAccess | null);
      },
      error: () => {},
    });
    this.#realtime.start(id, () => {
      if (this.tab() === 'campaigns' || this.tab() === 'dashboard') this.loadTab();
    });
    this.loadTab();
  }

  ngOnDestroy(): void {
    this.#realtime.stop();
  }

  isSuperAdmin = () => this.#session.isSuperAdmin();
  canAction(action: string): boolean {
    if (this.isSuperAdmin()) return true;
    const actions = this.access()?.actions ?? [];
    return actions.includes(action);
  }

  setTab(t: BizTab): void {
    this.tab.set(t);
    this.error.set('');
    this.fieldErrors.set({});
    this.loadTab();
  }

  setCountry(c: LoyaltyCountryCode): void {
    this.country.set(c);
    this.loadTab();
  }

  loadTab(): void {
    const id = this.businessId();
    if (!id) return;
    switch (this.tab()) {
      case 'dashboard':
        this.loadDashboard();
        break;
      case 'settings':
        this.loadSettings();
        break;
      case 'campaigns':
        this.loadCampaigns();
        break;
      case 'customers':
        this.loadCustomers();
        break;
      case 'ledger':
        this.loadLedger();
        break;
      case 'audit':
        this.loadAudit();
        break;
      case 'reports':
        this.loadReports();
        break;
      case 'staff':
        this.loadStaff();
        break;
      default:
        break;
    }
  }

  loadDashboard(): void {
    this.loading.set(true);
    this.#api.getDashboard(this.businessId(), { from: this.dateFrom, to: this.dateTo }, this.country()).subscribe({
      next: res => {
        this.loading.set(false);
        if (res.status === false) return this.fail(res.msg, res.errorCode, res.field);
        this.dashboard.set((res.value ?? res.data ?? null) as LoyaltyDashboard | null);
      },
      error: err => this.handleError(err),
    });
  }

  loadSettings(): void {
    const id = this.businessId();
    this.#api.getCashbackSettings(id, this.country()).subscribe({
      next: res => {
        if (res.value) this.cashback = { ...this.cashback, ...res.value };
      },
    });
    this.#api.getPointsSettings(id, this.country()).subscribe({
      next: res => {
        if (res.value) this.points = { ...this.points, ...res.value };
      },
    });
  }

  saveCashback(): void {
    if (!this.canAction('settings')) return;
    this.#api.putCashbackSettings(this.businessId(), this.cashback, this.country()).subscribe({
      next: res => {
        if (res.status === false) return this.fail(res.msg, res.errorCode, res.field);
        this.#alerts.displaySuccess('Cashback actualizado.');
        this.cashback = { ...this.cashback, ...(res.value ?? {}) };
      },
      error: err => this.handleError(err),
    });
  }

  savePoints(): void {
    if (!this.canAction('settings')) return;
    this.#api.putPointsSettings(this.businessId(), this.points, this.country()).subscribe({
      next: res => {
        if (res.status === false) return this.fail(res.msg, res.errorCode, res.field);
        this.#alerts.displaySuccess('Puntos actualizados.');
      },
      error: err => this.handleError(err),
    });
  }

  editWindowLabel(settings: Record<string, unknown>): string {
    if (settings['editWindowOpen'] === false) return 'Ventana cerrada — solo encender/apagar o permiso override.';
    const exp = settings['editWindowExpiresAt'];
    return exp ? `Ventana hasta ${exp}` : 'Ventana abierta';
  }

  loadCampaigns(): void {
    this.loading.set(true);
    this.#api.listCampaigns(this.businessId(), this.campaignFilters, this.country()).subscribe({
      next: res => {
        this.loading.set(false);
        if (res.status === false) return this.fail(res.msg, res.errorCode, res.field);
        this.campaigns.set(extractLoyaltyItems(res));
      },
      error: err => this.handleError(err),
    });
  }

  previewCampaign(): void {
    this.#api.previewCampaign(this.businessId(), this.draft(), this.country()).subscribe({
      next: res => {
        if (res.status === false) return this.fail(res.msg, res.errorCode, res.field);
        const val = (res.value ?? {}) as { preview?: unknown; warnings?: string[] };
        this.preview.set(val.preview ?? null);
        this.previewWarnings.set(val.warnings ?? []);
      },
      error: err => this.handleError(err),
    });
  }

  saveCampaign(): void {
    if (!this.canAction('draft')) return;
    const id = this.selectedCampaignId();
    const req$ = id
      ? this.#api.updateCampaign(this.businessId(), id, this.draft(), this.country())
      : this.#api.createCampaign(this.businessId(), this.draft(), this.country());
    req$.subscribe({
      next: res => {
        if (res.status === false) return this.fail(res.msg, res.errorCode, res.field);
        this.#alerts.displaySuccess('Campaña guardada.');
        this.loadCampaigns();
      },
      error: err => this.handleError(err),
    });
  }

  publishCampaign(campaignId: number): void {
    if (!this.canAction('publish')) return;
    const reason = prompt('Motivo (requerido si override):') ?? '';
    this.#api
      .setCampaignStatus(this.businessId(), campaignId, { status: 'published', reason: reason.trim() || undefined }, this.country())
      .subscribe({
        next: res => {
          if (res.status === false) return this.fail(res.msg, res.errorCode, res.field);
          this.#alerts.displaySuccess('Publicada.');
          this.loadCampaigns();
        },
        error: err => this.handleError(err),
      });
  }

  loadCustomers(): void {
    this.loading.set(true);
    this.#api.listCustomers(this.businessId(), { search: this.customerSearch, page: 1 }, this.country()).subscribe({
      next: res => {
        this.loading.set(false);
        if (res.status === false) return this.fail(res.msg, res.errorCode, res.field);
        this.customers.set(extractLoyaltyItems(res));
      },
      error: err => this.handleError(err),
    });
  }

  runQuote(): void {
    if (!this.canAction('checkout')) return;
    this.#api.checkoutQuote(this.businessId(), this.checkoutBody, this.country()).subscribe({
      next: res => {
        if (res.status === false) return this.fail(res.msg, res.errorCode, res.field);
        const q = (res.value ?? res.data ?? null) as LoyaltyCheckoutQuote | null;
        this.quote.set(q);
        if (q?.rejectMessage) this.#alerts.displayError(String(q.rejectMessage));
      },
      error: err => this.handleError(err),
    });
  }

  runCommit(): void {
    if (!this.canAction('checkout')) return;
    if (!this.idempotencyKey) this.idempotencyKey = crypto.randomUUID();
    this.#api.checkoutCommit(this.businessId(), this.checkoutBody, this.idempotencyKey, this.country()).subscribe({
      next: res => {
        if (res.status === false) return this.fail(res.msg, res.errorCode, res.field);
        this.#alerts.displaySuccess('Venta registrada.');
        this.idempotencyKey = '';
        this.quote.set(null);
      },
      error: err => this.handleError(err),
    });
  }

  loadLedger(): void {
    this.#api.listLedger(this.businessId(), { from: this.dateFrom, to: this.dateTo, page: 1 }, this.country()).subscribe({
      next: res => {
        if (res.status === false) return;
        this.ledger.set(extractLoyaltyItems(res));
      },
    });
  }

  loadAudit(): void {
    this.#api.listAudit(this.businessId(), { from: this.dateFrom, to: this.dateTo, page: 1 }, this.country()).subscribe({
      next: res => {
        if (res.status === false) return;
        this.audit.set(extractLoyaltyItems(res));
      },
    });
  }

  loadReports(): void {
    this.#api.getReports(this.businessId(), { from: this.dateFrom, to: this.dateTo }, this.country()).subscribe({
      next: res => {
        if (res.status === false) return;
        this.reports.set((res.value ?? res.data ?? null) as Record<string, unknown> | null);
      },
    });
  }

  loadStaff(): void {
    this.#api.listStaff(this.businessId(), this.country()).subscribe({
      next: res => {
        this.staff.set((res.value ?? res.data ?? []) as unknown[]);
      },
    });
  }

  exportKind(kind: string): void {
    this.#api.exportCsv(this.businessId(), kind, { from: this.dateFrom, to: this.dateTo }, this.country()).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `loyalty-${kind}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      },
      error: err => this.handleError(err),
    });
  }

  auditDiff(row: LoyaltyAuditEntry): string[] {
    return jsonDiffKeys(row.before, row.after);
  }

  money(v: { amount?: number; currency?: string } | undefined): string {
    if (!v) return '-';
    return `${v.amount ?? 0} ${v.currency ?? ''}`.trim();
  }

  fieldError(name: string): string {
    return this.fieldErrors()[name] ?? '';
  }

  hubStatus(): string {
    return this.#realtime.hubConnected() ? 'SignalR conectado' : 'Solo polling catalog-version (60s)';
  }

  private handleError(err: unknown): void {
    this.loading.set(false);
    const { field, msg, errorCode } = readApiFieldError(err);
    const hint = loyaltyErrorHint(errorCode);
    this.error.set(hint ? `${msg} ${hint}` : msg);
    if (field) this.fieldErrors.set({ [field]: msg });
  }

  private fail(msg?: string, errorCode?: string, field?: string): void {
    const hint = loyaltyErrorHint(errorCode);
    this.error.set(hint ? `${msg ?? ''} ${hint}`.trim() : (msg ?? 'Error'));
    if (field) this.fieldErrors.set({ [field]: msg ?? '' });
  }
}
