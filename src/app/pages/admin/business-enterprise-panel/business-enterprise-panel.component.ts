import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import {
  AdminBusinessEnterpriseService,
  EnterpriseRecord,
} from '../../../core/admin-api/admin-business-enterprise.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { AlertService } from '../../../services/alert.service';
import { formatAdminMoney } from '../../../core/admin-api/content-status.util';

type EnterpriseTab =
  | 'orders'
  | 'branches'
  | 'delivery'
  | 'bookings'
  | 'wallet'
  | 'loyalty'
  | 'customers'
  | 'chat'
  | 'ads'
  | 'marketplace'
  | 'reports'
  | 'settings'
  | 'security'
  | 'support'
  | 'insights';

@Component({
  selector: 'app-business-enterprise-panel',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './business-enterprise-panel.component.html',
  styleUrl: './business-enterprise-panel.component.scss',
})
export class BusinessEnterprisePanelComponent implements OnInit {
  #api = inject(AdminBusinessEnterpriseService);
  #errors = inject(ApiErrorService);
  #context = inject(BusinessContextService);
  #alerts = inject(AlertService);
  #route = inject(ActivatedRoute);

  readonly formatMoney = formatAdminMoney;
  readonly tabs: Array<{ key: EnterpriseTab; label: string; module?: string }> = [
    { key: 'orders', label: 'Pedidos', module: 'delivery' },
    { key: 'branches', label: 'Sucursales', module: 'branches' },
    { key: 'delivery', label: 'Delivery metrics', module: 'delivery' },
    { key: 'bookings', label: 'Reservas+', module: 'bookings' },
    { key: 'wallet', label: 'Wallet', module: 'payments' },
    { key: 'loyalty', label: 'Fidelizacion', module: 'rewards' },
    { key: 'customers', label: 'Clientes', module: 'chat' },
    { key: 'chat', label: 'Chat tools', module: 'chat' },
    { key: 'ads', label: 'Ads ROI', module: 'ads' },
    { key: 'marketplace', label: 'Marketplace', module: 'products' },
    { key: 'reports', label: 'Export reportes', module: 'reports' },
    { key: 'settings', label: 'Configuracion' },
    { key: 'security', label: 'Seguridad' },
    { key: 'support', label: 'Soporte' },
    { key: 'insights', label: 'Insights IA', module: 'insights' },
  ];

  businessId = '';
  activeTab = signal<EnterpriseTab>('orders');
  loading = signal(false);
  error = signal('');
  items = signal<EnterpriseRecord[]>([]);
  detail = signal<EnterpriseRecord | null>(null);
  raw = signal<unknown>(null);

  // filters / forms
  orderChannel = '';
  orderStatus = '';
  selectedOrderKey = '';
  statusNote = '';
  branchId = '';
  branchForm: EnterpriseRecord = { name: '', address: '', hasDelivery: true, cashRegisterEnabled: true, inventoryEnabled: true, independentReports: true, status: 'active' };
  inventoryText = '[{"sku":"A1","name":"Producto","qty":10}]';
  cashRegisterForm = { name: 'Caja 1', openingBalance: 0, currency: 'CLP' };
  lastPinCode = '';
  calendarFrom = '';
  calendarTo = '';
  tableForm = { name: 'Mesa 1', capacity: 4, status: 'available' };
  capacityForm = { maxCovers: 50, maxConcurrent: 20 };
  waitlistForm = { name: '', phone: '', partySize: 2 };
  bookingId = '';
  transferForm = { amount: 0, target: '', idempotencyKey: '' };
  loyaltySettings: EnterpriseRecord = { pointsEnabled: true, pointsPerCurrencyUnit: 1, cashbackPercent: 2.5 };
  customerQuery = '';
  selectedCustomerId = '';
  chatPayloadText = '';
  campaignId = '';
  listingForm = { listingType: 'product', ownerType: 'BusinessProduct', ownerId: 0, title: '', status: 'draft' };
  reportType = 'sales';
  reportFrom = '';
  reportTo = '';
  reportFormat: 'json' | 'csv' = 'json';
  settingsJson = '{\n  "currency": "CLP",\n  "language": "es"\n}';
  twoFaCode = '';
  ipListText = '';
  ticketSubject = '';
  ticketBody = '';
  automationForm = { name: '', triggerKey: 'booking.created', actionKey: 'notify.client', isActive: true };

  ngOnInit(): void {
    this.businessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#context.activeBusinessId() ?? '';
    if (this.businessId) this.#context.setSelectedBusinessId(this.businessId);
    const tab = this.#route.snapshot.queryParamMap.get('tab') as EnterpriseTab | null;
    if (tab && this.tabs.some(item => item.key === tab)) this.activeTab.set(tab);
    const today = new Date();
    const week = new Date(today);
    week.setDate(today.getDate() + 7);
    this.calendarFrom = today.toISOString().slice(0, 10);
    this.calendarTo = week.toISOString().slice(0, 10);
    this.reportFrom = today.toISOString().slice(0, 8) + '01';
    this.reportTo = today.toISOString().slice(0, 10);
    this.loadTab(this.activeTab());
  }

  visibleTabs() {
    return this.tabs.filter(tab => !tab.module || this.#context.hasModule(tab.module));
  }

  setTab(tab: EnterpriseTab): void {
    this.activeTab.set(tab);
    this.error.set('');
    this.items.set([]);
    this.detail.set(null);
    this.raw.set(null);
    this.loadTab(tab);
  }

  loadTab(tab: EnterpriseTab = this.activeTab()): void {
    if (!this.businessId) {
      this.error.set('Selecciona un negocio activo.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    const done = () => this.loading.set(false);
    const fail = (err: unknown) => {
      this.loading.set(false);
      this.error.set(this.#errors.getErrorMessage(err));
    };

    switch (tab) {
      case 'orders':
        this.#api.listOrdersUnified(this.businessId, {
          channel: this.orderChannel,
          status: this.orderStatus,
          page: 1,
          pageSize: 50,
        }).pipe(finalize(done)).subscribe({
          next: r => this.applyList(r),
          error: fail,
        });
        break;
      case 'branches':
        this.#api.listBranches(this.businessId).pipe(finalize(done)).subscribe({
          next: r => this.applyList(r),
          error: fail,
        });
        break;
      case 'delivery':
        this.#api.deliveryMetrics(this.businessId).pipe(finalize(done)).subscribe({
          next: r => {
            this.detail.set(this.extract(r) as EnterpriseRecord);
            this.#api.deliveryCouriers(this.businessId).subscribe({
              next: c => this.items.set(this.asArray(this.extract(c))),
              error: () => this.items.set([]),
            });
          },
          error: fail,
        });
        break;
      case 'bookings':
        this.#api.bookingsCalendar(this.businessId, this.calendarFrom, this.calendarTo).pipe(finalize(done)).subscribe({
          next: r => {
            this.items.set(this.asArray(this.extract(r)));
            this.#api.listTables(this.businessId).subscribe({
              next: t => this.raw.set({ tables: this.asArray(this.extract(t)) }),
              error: () => undefined,
            });
            this.#api.listWaitlist(this.businessId).subscribe({
              next: w => this.detail.set({ waitlist: this.asArray(this.extract(w)) }),
              error: () => undefined,
            });
            this.#api.getCapacity(this.businessId).subscribe({
              next: c => {
                const cap = this.extract(c) as EnterpriseRecord | null;
                if (cap) {
                  this.capacityForm.maxCovers = Number(cap['maxCovers'] ?? 50);
                  this.capacityForm.maxConcurrent = Number(cap['maxConcurrent'] ?? 20);
                }
              },
              error: () => undefined,
            });
          },
          error: fail,
        });
        break;
      case 'wallet':
        this.#api.wallet(this.businessId).pipe(finalize(done)).subscribe({
          next: r => {
            this.detail.set(this.extract(r) as EnterpriseRecord);
            this.#api.walletMovements(this.businessId).subscribe({
              next: m => this.items.set(this.asArray(this.extract(m))),
              error: () => this.items.set([]),
            });
          },
          error: fail,
        });
        break;
      case 'loyalty':
        this.#api.loyaltySettings(this.businessId).pipe(finalize(done)).subscribe({
          next: r => {
            this.loyaltySettings = { ...this.loyaltySettings, ...(this.extract(r) as EnterpriseRecord ?? {}) };
            this.detail.set(this.loyaltySettings);
            this.#api.loyaltyHistory(this.businessId).subscribe({
              next: h => this.items.set(this.asArray(this.extract(h))),
              error: () => this.items.set([]),
            });
          },
          error: fail,
        });
        break;
      case 'customers':
        this.#api.customers(this.businessId, { q: this.customerQuery, page: 1 }).pipe(finalize(done)).subscribe({
          next: r => this.applyList(r),
          error: fail,
        });
        break;
      case 'chat':
        this.#api.chatQuickReplies(this.businessId).pipe(finalize(done)).subscribe({
          next: r => {
            this.items.set(this.asArray(this.extract(r)));
            this.#api.chatTags(this.businessId).subscribe({
              next: t => this.raw.set({ tags: this.asArray(this.extract(t)) }),
              error: () => undefined,
            });
            this.#api.chatAutomations(this.businessId).subscribe({
              next: a => this.detail.set({ automations: this.asArray(this.extract(a)) }),
              error: () => undefined,
            });
          },
          error: fail,
        });
        break;
      case 'ads':
        this.loading.set(false);
        break;
      case 'marketplace':
        this.#api.marketplaceListings(this.businessId).pipe(finalize(done)).subscribe({
          next: r => this.applyList(r),
          error: fail,
        });
        break;
      case 'reports':
        this.loading.set(false);
        break;
      case 'settings':
        this.#api.settings(this.businessId).pipe(finalize(done)).subscribe({
          next: r => {
            const data = this.extract(r);
            this.detail.set(data as EnterpriseRecord);
            this.settingsJson = JSON.stringify((data as EnterpriseRecord)?.['settings'] ?? data ?? {}, null, 2);
          },
          error: fail,
        });
        break;
      case 'security':
        this.#api.sessions(this.businessId).pipe(finalize(done)).subscribe({
          next: r => {
            this.items.set(this.asArray(this.extract(r)));
            this.#api.ipAllowlist(this.businessId).subscribe({
              next: ip => {
                const data = this.extract(ip) as EnterpriseRecord | null;
                const ips = Array.isArray(data?.['ips']) ? (data!['ips'] as string[]) : [];
                this.ipListText = ips.join('\n');
                this.detail.set(data);
              },
              error: () => undefined,
            });
            this.#api.auditLogs(this.businessId).subscribe({
              next: a => this.raw.set({ audit: this.asArray(this.extract(a)) }),
              error: () => undefined,
            });
          },
          error: fail,
        });
        break;
      case 'support':
        this.#api.supportTickets(this.businessId).pipe(finalize(done)).subscribe({
          next: r => {
            this.applyList(r);
            this.#api.systemStatus().subscribe({
              next: s => this.detail.set(this.extract(s) as EnterpriseRecord),
              error: () => undefined,
            });
            this.#api.helpArticles().subscribe({
              next: h => this.raw.set({ articles: this.asArray(this.extract(h)) }),
              error: () => undefined,
            });
          },
          error: fail,
        });
        break;
      case 'insights':
        this.#api.recommendations(this.businessId).pipe(finalize(done)).subscribe({
          next: r => {
            this.items.set(this.asArray(this.extract(r)));
            this.#api.predictions(this.businessId).subscribe({
              next: p => this.detail.set(this.extract(p) as EnterpriseRecord),
              error: () => undefined,
            });
            this.#api.automations(this.businessId).subscribe({
              next: a => this.raw.set({ automations: this.asArray(this.extract(a)) }),
              error: () => undefined,
            });
          },
          error: fail,
        });
        break;
    }
  }

  // —— Actions ——
  updateOrderStatus(): void {
    if (!this.selectedOrderKey || !this.orderStatus) return;
    this.run(() => this.#api.updateOrderUnifiedStatus(this.businessId, this.selectedOrderKey, this.orderStatus, this.statusNote));
  }

  createBranch(): void {
    this.run(() => this.#api.createBranch(this.businessId, this.branchForm), 'Sucursal creada.');
  }

  selectBranch(branch: EnterpriseRecord): void {
    this.branchId = String(branch['id'] ?? '');
    this.#api.branchDashboard(this.businessId, this.branchId).subscribe({
      next: r => this.detail.set(this.extract(r) as EnterpriseRecord),
      error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)),
    });
  }

  saveInventory(): void {
    if (!this.branchId) return;
    try {
      const items = JSON.parse(this.inventoryText);
      this.run(() => this.#api.putBranchInventory(this.businessId, this.branchId, { items }), 'Inventario guardado.');
    } catch {
      this.#alerts.displayError('JSON de inventario invalido.');
    }
  }

  createCashRegister(): void {
    if (!this.branchId) return;
    this.run(() => this.#api.createCashRegister(this.businessId, this.branchId, this.cashRegisterForm), 'Caja creada.');
  }

  regenerateQr(): void {
    if (!this.branchId) return;
    this.run(() => this.#api.regenerateBranchQr(this.businessId, this.branchId), 'QR regenerado.');
  }

  createPin(): void {
    if (!this.branchId) return;
    this.loading.set(true);
    this.#api.createBranchPin(this.businessId, this.branchId, { label: 'PIN sede' }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: r => {
        const data = this.extract(r) as EnterpriseRecord | null;
        this.lastPinCode = String(data?.['pinCode'] ?? '');
        this.#alerts.displaySuccess(this.lastPinCode ? `PIN generado (guardalo ahora): ${this.lastPinCode}` : 'PIN creado.');
      },
      error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)),
    });
  }

  deleteBranch(): void {
    if (!this.branchId || !confirm('Eliminar sucursal?')) return;
    this.run(() => this.#api.deleteBranch(this.businessId, this.branchId), 'Sucursal eliminada.');
  }

  createTable(): void {
    this.run(() => this.#api.createTable(this.businessId, this.tableForm), 'Mesa creada.');
  }

  saveCapacity(): void {
    this.run(() => this.#api.putCapacity(this.businessId, { ...this.capacityForm, payload: {} }), 'Capacidad guardada.');
  }

  addWaitlist(): void {
    this.run(() => this.#api.createWaitlist(this.businessId, this.waitlistForm), 'Agregado a lista de espera.');
  }

  bookingAction(action: 'remind' | 'check-in' | 'check-out'): void {
    if (!this.bookingId) return;
    const req = action === 'remind'
      ? this.#api.remindBooking(this.businessId, this.bookingId)
      : action === 'check-in'
        ? this.#api.checkInBooking(this.businessId, this.bookingId)
        : this.#api.checkOutBooking(this.businessId, this.bookingId);
    this.run(() => req, `Reserva: ${action}`);
  }

  saveLoyalty(): void {
    this.run(() => this.#api.putLoyaltySettings(this.businessId, this.loyaltySettings), 'Fidelizacion guardada.');
  }

  loadCustomerTimeline(): void {
    if (!this.selectedCustomerId) return;
    this.#api.customerTimeline(this.businessId, this.selectedCustomerId).subscribe({
      next: r => this.raw.set({ timeline: this.asArray(this.extract(r)) }),
      error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)),
    });
  }

  createQuickReply(): void {
    this.run(() => this.#api.createChatQuickReply(this.businessId, {
      payload: { text: this.chatPayloadText },
      isActive: true,
    }), 'Respuesta rapida creada.');
  }

  createChatTag(): void {
    this.run(() => this.#api.createChatTag(this.businessId, {
      payload: { name: this.chatPayloadText },
      isActive: true,
    }), 'Etiqueta creada.');
  }

  loadAdsRoi(): void {
    if (!this.campaignId) return;
    this.loading.set(true);
    this.#api.adsCampaignResults(this.businessId, this.campaignId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: r => this.detail.set(this.extract(r) as EnterpriseRecord),
      error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)),
    });
  }

  createListing(): void {
    this.run(() => this.#api.createMarketplaceListing(this.businessId, {
      ...this.listingForm,
      payload: {},
    }), 'Listing creado.');
  }

  exportReport(): void {
    this.loading.set(true);
    if (this.reportFormat === 'csv') {
      this.#api.reportCsv(this.businessId, this.reportType, {
        from: this.reportFrom,
        to: this.reportTo,
      }).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: csv => {
          this.downloadCsv(csv, `${this.reportType}.csv`);
          this.#alerts.displaySuccess('CSV descargado.');
        },
        error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)),
      });
      return;
    }
    this.#api.reportJson(this.businessId, this.reportType, {
      from: this.reportFrom,
      to: this.reportTo,
    }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: r => {
        this.raw.set(this.extract(r));
        this.#alerts.displaySuccess('Reporte cargado.');
      },
      error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)),
    });
  }

  saveSettings(): void {
    try {
      const settings = JSON.parse(this.settingsJson);
      this.run(() => this.#api.putSettings(this.businessId, settings), 'Configuracion guardada.');
    } catch {
      this.#alerts.displayError('JSON de settings invalido.');
    }
  }

  enable2fa(): void {
    this.run(() => this.#api.enable2fa(this.businessId), '2FA iniciado. Revisa el codigo.');
  }

  verify2fa(): void {
    this.run(() => this.#api.verify2fa(this.businessId, this.twoFaCode), '2FA verificado.');
  }

  saveIpAllowlist(): void {
    const ips = this.ipListText.split(/[\n,]+/).map(v => v.trim()).filter(Boolean);
    this.run(() => this.#api.putIpAllowlist(this.businessId, ips), 'Lista blanca actualizada.');
  }

  revokeSession(sessionId: string | number): void {
    this.run(() => this.#api.revokeSession(this.businessId, sessionId), 'Sesion revocada.');
  }

  createTicket(): void {
    this.run(() => this.#api.createSupportTicket(this.businessId, {
      subject: this.ticketSubject,
      body: this.ticketBody,
    }), 'Ticket creado.');
  }

  createAutomation(): void {
    this.run(() => this.#api.createAutomation(this.businessId, {
      ...this.automationForm,
      payload: {},
    }), 'Automatizacion creada.');
  }

  transferWallet(): void {
    this.run(() => this.#api.walletTransfers(this.businessId, {
      amount: this.transferForm.amount,
      target: this.transferForm.target,
      idempotencyKey: this.transferForm.idempotencyKey || `tx-${Date.now()}`,
    }), 'Transferencia encolada.');
  }

  private run(factory: () => import('rxjs').Observable<unknown>, success = 'OK'): void {
    this.loading.set(true);
    factory().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: () => {
        this.#alerts.displaySuccess(success);
        this.loadTab();
      },
      error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)),
    });
  }

  private applyList(response: unknown): void {
    const data = this.extract(response);
    this.items.set(this.asArray(data));
    this.raw.set(data);
  }

  private extract(response: unknown): unknown {
    if (!response || typeof response !== 'object') return response;
    const r = response as { value?: unknown; data?: unknown; status?: boolean; msg?: string };
    if (r.status === false) {
      this.error.set(r.msg ?? 'Error de negocio.');
      return null;
    }
    return r.value ?? r.data ?? response;
  }

  private asArray(value: unknown): EnterpriseRecord[] {
    if (Array.isArray(value)) return value as EnterpriseRecord[];
    if (value && typeof value === 'object') {
      const record = value as EnterpriseRecord;
      for (const key of ['items', 'results', 'data', 'orders', 'customers', 'branches']) {
        if (Array.isArray(record[key])) return record[key] as EnterpriseRecord[];
      }
    }
    return [];
  }

  private downloadCsv(content: string, filename: string): void {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  display(value: unknown): string {
    if (value == null) return '—';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }

  currencyOf(wallet: EnterpriseRecord): string {
    return String(wallet['currency'] || 'CLP');
  }

  sessionIdOf(session: EnterpriseRecord): string | number {
    return (session['id'] ?? session['sessionId'] ?? '') as string | number;
  }
}
