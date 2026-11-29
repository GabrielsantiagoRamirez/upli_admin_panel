import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AdminPaymentEngineService } from '../../../core/admin-api/admin-payment-engine.service';
import {
  CreatePaymentEngineRequest,
  PAYMENT_ENGINE_ORIGINS,
  PAYMENT_ENGINE_STATUSES,
  PaymentEngineRequestRow,
} from '../../../core/admin-api/admin-payment-engine.models';
import {
  paymentEngineStatusClass,
  paymentEngineStatusLabel,
} from '../../../core/admin-api/payment-engine-status.util';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';
import { CiervoQrDisplayComponent } from '../../../shared/ciervo-qr-display/ciervo-qr-display.component';

@Component({
  selector: 'app-payment-links',
  standalone: true,
  imports: [CommonModule, FormsModule, CiervoQrDisplayComponent],
  templateUrl: './payment-links.component.html',
  styleUrl: './payment-links.component.scss',
})
export class PaymentLinksComponent implements OnInit {
  #api = inject(AdminPaymentEngineService);
  #session = inject(AdminSessionService);
  #businessContext = inject(BusinessContextService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);
  #route = inject(ActivatedRoute);

  loading = signal(false);
  actionLoading = signal(false);
  error = signal('');
  items = signal<PaymentEngineRequestRow[]>([]);
  selected = signal<PaymentEngineRequestRow | null>(null);
  created = signal<PaymentEngineRequestRow | null>(null);
  hasNextPage = signal(false);

  originOptions = PAYMENT_ENGINE_ORIGINS;
  statusOptions = PAYMENT_ENGINE_STATUSES;
  statusLabel = paymentEngineStatusLabel;
  statusClass = paymentEngineStatusClass;

  filters = { page: 1, pageSize: 50, status: '', origin: '' };

  createForm: CreatePaymentEngineRequest = {
    mode: 4,
    amount: 0,
    currency: 'COP',
    concept: '',
    generatePin: true,
    payerUsername: '',
  };

  isSuperAdmin = () => this.#session.isSuperAdmin();
  canView = () =>
    this.isSuperAdmin() ||
    this.#session.isBusinessOwner() ||
    this.#session.hasPermission('payments.view');

  ngOnInit(): void {
    const businessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#businessContext.activeBusinessId();
    if (businessId && !this.isSuperAdmin()) {
      this.#businessContext.setSelectedBusinessId(businessId);
    }
    if (!this.canView()) {
      this.error.set('No tienes permiso para ver links de cobro.');
      return;
    }
    this.load();
  }

  load(page = this.filters.page): void {
    if (!this.canView()) return;
    this.filters.page = page;
    this.loading.set(true);
    this.error.set('');

    if (this.isSuperAdmin()) {
      this.#api.listAdminRequests(this.filters).subscribe({
        next: response => {
          this.loading.set(false);
          if (response.status === false || response.success === false) {
            this.error.set(response.msg ?? response.message ?? 'No se pudieron cargar los cobros.');
            this.items.set([]);
            return;
          }
          const rows = (response.value ?? response.data ?? []) as PaymentEngineRequestRow[];
          this.items.set(Array.isArray(rows) ? rows : []);
          this.hasNextPage.set(this.items().length >= this.filters.pageSize);
        },
        error: err => this.handleError(err),
      });
      return;
    }

    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId) {
      this.loading.set(false);
      this.error.set('Selecciona un negocio para consultar cobros enviados.');
      return;
    }

    this.#api.listBusinessSent().subscribe({
      next: response => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.error.set(response.msg ?? response.message ?? 'No se pudieron cargar los cobros.');
          this.items.set([]);
          return;
        }
        const rows = (response.value ?? response.data ?? []) as PaymentEngineRequestRow[];
        this.items.set(Array.isArray(rows) ? rows : []);
        this.hasNextPage.set(false);
      },
      error: err => this.handleError(err),
    });
  }

  createCharge(): void {
    const businessId = Number(this.#businessContext.activeBusinessId());
    if (!businessId) {
      this.#alerts.displayError('Selecciona un negocio activo.');
      return;
    }
    if (!this.createForm.amount || this.createForm.amount <= 0) {
      this.#alerts.displayError('Indica un monto válido.');
      return;
    }
    const payer = this.createForm.payerUsername?.trim().replace(/^@/, '');
    if (!payer) {
      this.#alerts.displayError('Indica el @usuario del cliente que pagará (requerido en v1).');
      return;
    }

    this.actionLoading.set(true);
    this.created.set(null);
    const payload: CreatePaymentEngineRequest = {
      mode: 4,
      businessId,
      amount: this.createForm.amount,
      currency: (this.createForm.currency || 'COP').trim().toUpperCase(),
      concept: this.createForm.concept?.trim() || undefined,
      generatePin: !!this.createForm.generatePin,
      payerUsername: payer,
    };

    this.#api.createBusinessRequest(payload).subscribe({
      next: response => {
        this.actionLoading.set(false);
        if (response.status === false || response.success === false) {
          this.#alerts.displayError(response.msg ?? response.message ?? 'No se pudo crear el cobro.');
          return;
        }
        const row = (response.value ?? response.data ?? null) as PaymentEngineRequestRow | null;
        this.created.set(row);
        this.#alerts.displaySuccess(response.msg ?? 'Cobro creado. Muestra el QR o comparte el link.');
        this.load(1);
      },
      error: err => {
        this.actionLoading.set(false);
        this.#alerts.displayError(this.#errors.getErrorMessage(err));
      },
    });
  }

  openDetail(row: PaymentEngineRequestRow): void {
    this.selected.set(row);
    this.created.set(null);
  }

  closeDetail(): void {
    this.selected.set(null);
  }

  dismissCreated(): void {
    this.created.set(null);
  }

  displayRow(): PaymentEngineRequestRow | null {
    return this.created() ?? this.selected();
  }

  async copyText(value: string | null | undefined, label: string): Promise<void> {
    const text = String(value ?? '').trim();
    if (!text) {
      this.#alerts.displayError(`No hay ${label} para copiar.`);
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      this.#alerts.displaySuccess(`${label} copiado.`);
    } catch {
      this.#alerts.displayError(`No se pudo copiar ${label}.`);
    }
  }

  amountLabel(row: PaymentEngineRequestRow): string {
    const value = row.finalAmount ?? row.amount ?? 0;
    return `${value} ${row.currency ?? ''}`.trim();
  }

  private handleError(err: unknown): void {
    this.loading.set(false);
    this.error.set(this.#errors.getErrorMessage(err));
  }
}
