import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminFinancialService } from '../../../core/admin-api/admin-financial.service';
import { FinancialHistoryFilters, FinancialHistoryItem } from '../../../core/admin-api/admin-financial.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { extractPagedItems, extractTotalPages } from '../../../core/admin-api/paged-response.util';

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
  needsUserId = signal(true);

  filters: FinancialHistoryFilters = {
    page: 1,
    pageSize: 20,
    userId: '',
    businessId: '',
    type: '',
    status: '',
    reference: '',
    dateFrom: '',
    dateTo: '',
  };

  ngOnInit(): void {}

  load(page = this.filters.page): void {
    if (!String(this.filters.userId ?? '').trim()) {
      this.needsUserId.set(true);
      this.error.set('Indica userId para consultar el historial financiero global.');
      this.items.set([]);
      return;
    }
    this.needsUserId.set(false);
    this.filters.page = page;
    this.loading.set(true);
    this.error.set('');
    this.#api.getAdminFinancialHistory(this.filters).subscribe({
      next: response => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.error.set(response.msg ?? response.message ?? 'No se pudo cargar el historial.');
          this.items.set([]);
          return;
        }
        this.items.set(extractPagedItems<FinancialHistoryItem>(response));
        this.totalPages.set(extractTotalPages(response));
      },
      error: err => {
        this.loading.set(false);
        this.error.set(this.#errors.getErrorMessage(err));
      },
    });
  }
}
