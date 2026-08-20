import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminMercadoPagoFundsService } from '../../../core/admin-api/admin-mercadopago-funds.service';
import { BusinessMercadoPagoFunds } from '../../../core/admin-api/admin-mercadopago-funds.models';
import { AdminPaymentsService } from '../../../core/admin-api/admin-payments.service';
import { PaymentIntent } from '../../../core/admin-api/admin-payments.models';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { formatAdminDate, formatAdminMoney } from '../../../core/admin-api/content-status.util';
import { paymentStatusClass, paymentStatusLabel } from '../../../core/admin-api/payment-status.util';

@Component({
  selector: 'app-mercadopago-funds-business',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './mercadopago-funds-business.component.html',
  styleUrl: './mercadopago-funds-business.component.scss',
})
export class MercadopagoFundsBusinessComponent implements OnInit {
  #fundsApi = inject(AdminMercadoPagoFundsService);
  #paymentsApi = inject(AdminPaymentsService);
  #session = inject(AdminSessionService);
  #context = inject(BusinessContextService);
  #errors = inject(ApiErrorService);
  #route = inject(ActivatedRoute);

  readonly formatMoney = formatAdminMoney;
  readonly formatDate = formatAdminDate;
  readonly statusLabel = paymentStatusLabel;
  readonly statusClass = paymentStatusClass;

  loading = signal(false);
  error = signal('');
  funds = signal<BusinessMercadoPagoFunds | null>(null);
  payments = signal<PaymentIntent[]>([]);
  totalPages = signal(1);

  filters = { page: 1, pageSize: 20 };

  canView = () =>
    this.#session.isSuperAdmin()
    || this.#session.isBusinessOwner()
    || this.#session.hasPermission('payments.view');

  businessId = () =>
    this.#route.snapshot.paramMap.get('businessId') ?? this.#context.activeBusinessId() ?? '';

  ngOnInit(): void {
    const id = this.businessId();
    if (id && !this.#session.isSuperAdmin()) {
      this.#context.setSelectedBusinessId(id);
    }
    if (!this.canView()) {
      this.error.set('No tienes permiso para ver fondos Mercado Pago (payments.view).');
      return;
    }
    this.load();
  }

  load(page = this.filters.page): void {
    const businessId = this.businessId();
    if (!businessId) {
      this.error.set('Selecciona un negocio para consultar fondos Mercado Pago.');
      return;
    }
    this.filters.page = page;
    this.loading.set(true);
    this.error.set('');

    this.#fundsApi.getBusinessFunds(businessId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? response.message ?? 'No se pudieron cargar los fondos.');
          this.funds.set(null);
          return;
        }
        this.funds.set((response.value ?? response.data ?? null) as BusinessMercadoPagoFunds | null);
        this.loadPayments(businessId);
      },
      error: err => {
        this.error.set(this.#errors.getErrorMessage(err));
        this.funds.set(null);
      },
    });
  }

  sourceHint(source?: string | null): string {
    if (source === 'ciervo_ledger') {
      return 'Calculado desde movimientos CIERVO (cuenta MP de plataforma por país). No es el saldo OAuth del comercio en Mercado Pago.';
    }
    return 'Los cobros MP registrados en CIERVO se atribuyen a tu comercio menos la comisión de plataforma.';
  }

  currency(): string {
    return this.funds()?.currency ?? 'COP';
  }

  intentId(item: PaymentIntent): string | number {
    return item.paymentIntentId ?? item.id ?? '';
  }

  private loadPayments(businessId: string): void {
    this.#paymentsApi.getBusinessPayments(businessId, {
      ...this.filters,
      providerCode: 2,
    }).subscribe({
      next: response => {
        if (response.status === false || response.success === false) {
          this.payments.set([]);
          return;
        }
        const data = response.value ?? response.data ?? [];
        if (Array.isArray(data)) {
          this.payments.set(data as PaymentIntent[]);
          this.totalPages.set(1);
          return;
        }
        if (data && typeof data === 'object') {
          const record = data as { items?: PaymentIntent[]; totalPages?: number };
          this.payments.set(record.items ?? []);
          this.totalPages.set(Math.max(1, Number(record.totalPages ?? 1)));
        }
      },
      error: () => this.payments.set([]),
    });
  }
}
