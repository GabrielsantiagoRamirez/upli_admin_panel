import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminFinancialService } from '../../../core/admin-api/admin-financial.service';
import { AdminPaymentApprovalRow, PAYMENT_REQUEST_STATUSES } from '../../../core/admin-api/admin-financial.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { extractPagedItems, extractTotalPages } from '../../../core/admin-api/paged-response.util';

@Component({
  selector: 'app-payment-approvals',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './payment-approvals.component.html',
  styleUrl: './payment-approvals.component.scss',
})
export class PaymentApprovalsComponent implements OnInit {
  #api = inject(AdminFinancialService);
  #errors = inject(ApiErrorService);

  loading = signal(false);
  detailLoading = signal(false);
  error = signal('');
  items = signal<AdminPaymentApprovalRow[]>([]);
  selected = signal<AdminPaymentApprovalRow | null>(null);
  totalPages = signal(1);
  statusOptions = PAYMENT_REQUEST_STATUSES;

  filters = { page: 1, pageSize: 20, status: '', userId: '', businessId: '' };

  ngOnInit(): void {
    this.load();
  }

  load(page = this.filters.page): void {
    this.filters.page = page;
    this.loading.set(true);
    this.error.set('');
    this.#api.getAdminPaymentApprovals(this.filters).subscribe({
      next: response => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.error.set(response.msg ?? response.message ?? 'No se pudieron cargar aprobaciones.');
          this.items.set([]);
          return;
        }
        this.items.set(extractPagedItems<AdminPaymentApprovalRow>(response));
        this.totalPages.set(extractTotalPages(response));
      },
      error: err => {
        this.loading.set(false);
        this.error.set(this.#errors.getErrorMessage(err));
      },
    });
  }

  openDetail(row: AdminPaymentApprovalRow): void {
    if (!row.id) {
      this.selected.set(row);
      return;
    }
    this.detailLoading.set(true);
    this.#api.getAdminPaymentApproval(row.id).subscribe({
      next: response => {
        this.detailLoading.set(false);
        if (response.status === false || response.success === false) {
          this.error.set(response.msg ?? response.message ?? 'No se pudo cargar detalle.');
          return;
        }
        this.selected.set((response.value ?? response.data ?? row) as AdminPaymentApprovalRow);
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
}
