import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminFinancialService } from '../../../core/admin-api/admin-financial.service';
import { FinancialHistoryFilters, FinancialHistoryItem } from '../../../core/admin-api/admin-financial.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { extractPagedItems, extractTotalPages } from '../../../core/admin-api/paged-response.util';
import { formatBusinessEntity, formatUserEntity } from '../../../core/admin-api/admin-entity-display.util';

type HistoryMode = 'user' | 'global';

@Component({
  selector: 'app-admin-financial-history',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-financial-history.component.html',
  styleUrl: './admin-financial-history.component.scss',
})
export class AdminFinancialHistoryComponent implements OnInit {
  #api = inject(AdminFinancialService);
  #errors = inject(ApiErrorService);

  loading = signal(false);
  error = signal('');
  items = signal<FinancialHistoryItem[]>([]);
  totalPages = signal(1);
  needsFilter = signal(true);
  mode = signal<HistoryMode>('global');

  readonly userDisplay = formatUserEntity;
  readonly businessDisplay = formatBusinessEntity;

  filters: FinancialHistoryFilters = {
    page: 1,
    pageSize: 20,
    userId: '',
    ciervoId: '',
    q: '',
    businessId: '',
    type: '',
    status: '',
    reference: '',
    dateFrom: '',
    dateTo: '',
  };

  ngOnInit(): void {
    this.load(1);
  }

  setMode(next: HistoryMode): void {
    this.mode.set(next);
    this.filters.page = 1;
    if (next === 'global') {
      this.load(1);
      return;
    }
    this.needsFilter.set(true);
    this.items.set([]);
    this.error.set('Indica userId, ID Ciervo o búsqueda global para consultar el historial por usuario.');
  }

  load(page = this.filters.page): void {
    if (this.mode() === 'user') {
      this.loadUserHistory(page);
      return;
    }
    this.loadGlobalHistory(page);
  }

  private loadUserHistory(page = this.filters.page): void {
    const hasUser = String(this.filters.userId ?? '').trim();
    const hasCiervo = String(this.filters.ciervoId ?? '').trim();
    const hasQuery = String(this.filters.q ?? '').trim();
    if (!hasUser && !hasCiervo && !hasQuery) {
      this.needsFilter.set(true);
      this.error.set('Indica userId, ID Ciervo o búsqueda global para consultar el historial.');
      this.items.set([]);
      return;
    }
    this.needsFilter.set(false);
    this.filters.page = page;
    this.loading.set(true);
    this.error.set('');
    this.#api.getAdminFinancialHistory(this.filters).subscribe({
      next: response => this.handleResponse(response),
      error: err => this.handleError(err),
    });
  }

  private loadGlobalHistory(page = this.filters.page): void {
    this.needsFilter.set(false);
    this.filters.page = page;
    this.loading.set(true);
    this.error.set('');
    const { page: p, pageSize, dateFrom, dateTo, type, status } = this.filters;
    this.#api.getGlobalFinancialHistory({ page: p, pageSize, dateFrom, dateTo, type, status }).subscribe({
      next: response => this.handleResponse(response),
      error: err => this.handleError(err),
    });
  }

  private handleResponse(response: { status?: boolean; success?: boolean; msg?: string; message?: string }): void {
    this.loading.set(false);
    if (response.status === false || response.success === false) {
      this.error.set(response.msg ?? response.message ?? 'No se pudo cargar el historial.');
      this.items.set([]);
      return;
    }
    this.items.set(extractPagedItems<FinancialHistoryItem>(response));
    this.totalPages.set(extractTotalPages(response));
  }

  private handleError(err: unknown): void {
    this.loading.set(false);
    this.error.set(this.#errors.getErrorMessage(err));
  }
}
