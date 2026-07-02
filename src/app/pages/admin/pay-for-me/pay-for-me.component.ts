import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminFinancialService } from '../../../core/admin-api/admin-financial.service';
import { AdminPaymentRequestRow, PAYMENT_REQUEST_STATUSES } from '../../../core/admin-api/admin-financial.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { extractPagedItems, extractTotalPages } from '../../../core/admin-api/paged-response.util';
import { formatUserEntity } from '../../../core/admin-api/admin-entity-display.util';

@Component({
  selector: 'app-pay-for-me',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './pay-for-me.component.html',
  styleUrl: './pay-for-me.component.scss',
})
export class PayForMeComponent implements OnInit {
  #api = inject(AdminFinancialService);
  #errors = inject(ApiErrorService);

  loading = signal(false);
  detailLoading = signal(false);
  error = signal('');
  items = signal<AdminPaymentRequestRow[]>([]);
  selected = signal<AdminPaymentRequestRow | null>(null);
  totalPages = signal(1);
  statusOptions = PAYMENT_REQUEST_STATUSES;
  readonly userDisplay = formatUserEntity;

  filters = { page: 1, pageSize: 20, status: '', userId: '', businessId: '' };

  ngOnInit(): void {
    this.load();
  }

  load(page = this.filters.page): void {
    this.filters.page = page;
    this.loading.set(true);
    this.error.set('');
    this.#api.getAdminPaymentRequests(this.filters).subscribe({
      next: response => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.error.set(response.msg ?? response.message ?? 'No se pudieron cargar solicitudes.');
          this.items.set([]);
          return;
        }
        this.items.set(extractPagedItems<AdminPaymentRequestRow>(response));
        this.totalPages.set(extractTotalPages(response));
      },
      error: err => {
        this.loading.set(false);
        this.error.set(this.#errors.getErrorMessage(err));
      },
    });
  }

  openDetail(row: AdminPaymentRequestRow): void {
    if (!row.id) {
      this.selected.set(row);
      return;
    }
    this.detailLoading.set(true);
    this.#api.getAdminPaymentRequest(row.id).subscribe({
      next: response => {
        this.detailLoading.set(false);
        if (response.status === false || response.success === false) {
          this.error.set(response.msg ?? response.message ?? 'No se pudo cargar detalle.');
          return;
        }
        this.selected.set((response.value ?? response.data ?? row) as AdminPaymentRequestRow);
      },
      error: err => {
        this.detailLoading.set(false);
        this.error.set(this.#errors.getErrorMessage(err));
      },
    });
  }

  closeDetail(): void {
    this.selected.set(null);
  }

  chatConversationId(row: AdminPaymentRequestRow): number | null {
    const id = row.chatConversationId ?? row['chatConversationId'];
    return typeof id === 'number' ? id : null;
  }
}
