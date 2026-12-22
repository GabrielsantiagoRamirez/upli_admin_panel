import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminMercadoPagoFundsService } from '../../../core/admin-api/admin-mercadopago-funds.service';
import {
  MercadoPagoAdminSummary,
  MercadoPagoRequestRow,
  MP_COUNTRY_OPTIONS,
  MP_REQUEST_STATUS_OPTIONS,
} from '../../../core/admin-api/admin-mercadopago-funds.models';
import { extractApiPaged } from '../../../core/admin-api/admin-list.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { formatAdminDate, formatAdminMoney } from '../../../core/admin-api/content-status.util';
import { paymentStatusClass, paymentStatusLabel } from '../../../core/admin-api/payment-status.util';
import { AdminEntitySearchComponent, EntitySearchSelection } from '../../../shared/admin-entity-search/admin-entity-search.component';

@Component({
  selector: 'app-mercadopago-funds-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, AdminEntitySearchComponent],
  templateUrl: './mercadopago-funds-admin.component.html',
  styleUrl: './mercadopago-funds-admin.component.scss',
})
export class MercadopagoFundsAdminComponent implements OnInit {
  #api = inject(AdminMercadoPagoFundsService);
  #errors = inject(ApiErrorService);
  #route = inject(ActivatedRoute);

  readonly formatMoney = formatAdminMoney;
  readonly formatDate = formatAdminDate;
  readonly statusLabel = paymentStatusLabel;
  readonly statusClass = paymentStatusClass;
  readonly countryOptions = MP_COUNTRY_OPTIONS;
  readonly statusOptions = MP_REQUEST_STATUS_OPTIONS;

  loading = signal(false);
  summaryLoading = signal(false);
  error = signal('');
  summary = signal<MercadoPagoAdminSummary | null>(null);
  items = signal<MercadoPagoRequestRow[]>([]);
  totalPages = signal(1);

  summaryFilters = { from: '', to: '' };
  filters = {
    page: 1,
    pageSize: 20,
    businessId: '',
    countryCode: '',
    status: '',
    from: '',
    to: '',
  };

  ngOnInit(): void {
    const country = this.#route.snapshot.queryParamMap.get('countryCode');
    if (country === 'CO' || country === 'CL') this.filters.countryCode = country;
    const businessId = this.#route.snapshot.queryParamMap.get('businessId');
    if (businessId) this.filters.businessId = businessId;
    this.loadSummary();
    this.loadRequests();
  }

  onBusinessPicked(selection: EntitySearchSelection): void {
    this.filters.businessId = selection.id ?? '';
  }

  loadSummary(): void {
    this.summaryLoading.set(true);
    this.#api.getAdminSummary(this.summaryFilters).pipe(finalize(() => this.summaryLoading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudo cargar el resumen MP.');
          this.summary.set(null);
          return;
        }
        this.summary.set((response.value ?? response.data ?? null) as MercadoPagoAdminSummary | null);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  loadRequests(page = this.filters.page): void {
    this.filters.page = page;
    this.loading.set(true);
    this.error.set('');
    this.#api.getAdminRequests(this.filters).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudieron cargar las solicitudes MP.');
          this.items.set([]);
          return;
        }
        const paged = extractApiPaged<MercadoPagoRequestRow>(response);
        this.items.set(paged.items);
        this.totalPages.set(paged.totalPages);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  applyFilters(): void {
    this.loadSummary();
    this.loadRequests(1);
  }

  summaryCurrency(): string | null {
    const rows = this.summary()?.byCountry ?? [];
    const currency = rows[0]?.currency;
    return currency && rows.every(row => row.currency === currency) ? currency : null;
  }
}
