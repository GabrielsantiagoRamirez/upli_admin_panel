import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AdminPaymentsService } from '../../../core/admin-api/admin-payments.service';
import { AdminWalletCard } from '../../../core/admin-api/admin-payments.models';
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

  activeTab = signal<'intents' | 'transactions' | 'wallet'>('intents');
  loading = signal(false);
  error = signal('');
  items = signal<Record<string, unknown>[]>([]);
  walletCards = signal<AdminWalletCard[]>([]);
  totalPages = signal(1);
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

  setTab(tab: 'intents' | 'transactions' | 'wallet'): void {
    this.activeTab.set(tab);
    this.filters.page = 1;
    this.load();
  }

  load(page = this.filters.page): void {
    this.filters.page = page;
    const businessId = this.#businessContext.activeBusinessId();
    if (!this.isSuperAdmin() && !businessId) {
      this.error.set('Selecciona un negocio para consultar pagos.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    const request$ = this.isSuperAdmin()
      ? this.activeTab() === 'wallet'
        ? this.#paymentsService.getAdminWalletCards(this.filters)
        : this.activeTab() === 'intents'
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
          this.items.set([]);
          this.walletCards.set([]);
          return;
        }
        if (this.activeTab() === 'wallet') {
          this.walletCards.set(this.extractWalletCards(response));
          this.items.set([]);
          this.totalPages.set(1);
          return;
        }
        this.walletCards.set([]);
        this.items.set(this.extractArray(response));
        this.totalPages.set(this.extractTotalPages(response));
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

  walletBalance(card: AdminWalletCard): number {
    return Number(card.balance ?? 0);
  }

  walletHeld(card: AdminWalletCard): number {
    return Number(card.heldBalance ?? 0);
  }

  walletAvailable(card: AdminWalletCard): number {
    if (card.availableBalance !== undefined && card.availableBalance !== null) return Number(card.availableBalance);
    return this.walletBalance(card) - this.walletHeld(card);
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
