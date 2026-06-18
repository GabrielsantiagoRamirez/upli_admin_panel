import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AdminPaymentsService } from '../../../core/admin-api/admin-payments.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';

@Component({
  selector: 'app-admin-payments',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './payments.component.html',
  styleUrl: './payments.component.scss',
})
export class AdminPaymentsComponent implements OnInit {
  #paymentsService = inject(AdminPaymentsService);
  #sessionService = inject(AdminSessionService);
  #businessContext = inject(BusinessContextService);
  #apiErrorService = inject(ApiErrorService);
  #route = inject(ActivatedRoute);

  activeTab = signal<'intents' | 'transactions'>('intents');
  loading = signal(false);
  error = signal('');
  items = signal<Record<string, unknown>[]>([]);
  selectedBusinessId = '';
  filters = {
    page: 1,
    pageSize: 20,
    status: '',
  };

  isSuperAdmin = () => this.#sessionService.isSuperAdmin();

  ngOnInit(): void {
    this.selectedBusinessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#businessContext.activeBusinessId();
    if (!this.isSuperAdmin() && this.selectedBusinessId) {
      this.#businessContext.setSelectedBusinessId(this.selectedBusinessId);
    }
    this.load();
  }

  setTab(tab: 'intents' | 'transactions'): void {
    this.activeTab.set(tab);
    this.load();
  }

  load(): void {
    const businessId = this.#businessContext.activeBusinessId();
    if (!this.isSuperAdmin() && !businessId) {
      this.error.set('Selecciona un negocio para consultar pagos.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    const request$ = this.isSuperAdmin()
      ? this.activeTab() === 'intents'
        ? this.#paymentsService.getAdminIntents(this.filters)
        : this.#paymentsService.getAdminTransactions(this.filters)
      : this.activeTab() === 'intents'
        ? this.#paymentsService.getBusinessIntents(businessId, this.filters)
        : this.#paymentsService.getBusinessTransactions(businessId, this.filters);

    request$.subscribe({
      next: (response) => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.error.set(response.message ?? response.msg ?? 'No hay pagos para mostrar.');
          return;
        }
        this.items.set(this.extractArray(response));
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  value(item: Record<string, unknown>, ...keys: string[]): unknown {
    return keys.map(key => item[key]).find(value => value !== undefined && value !== null && value !== '') ?? '-';
  }

  private extractArray(response: ApiResponse<unknown>): Record<string, unknown>[] {
    const data = response.value ?? response.data ?? [];
    if (Array.isArray(data)) return data as Record<string, unknown>[];
    if (data && typeof data === 'object') {
      const record = data as Record<string, unknown>;
      const array = record['items'] ?? record['records'] ?? record['results'];
      if (Array.isArray(array)) return array as Record<string, unknown>[];
    }
    return [];
  }
}
