import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminFinancialService } from '../../../core/admin-api/admin-financial.service';
import { PaymentReceiptRow } from '../../../core/admin-api/admin-financial.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { extractPagedItems, extractTotalPages } from '../../../core/admin-api/paged-response.util';
import { formatBusinessEntity, formatUserEntity, receiptViewUrl } from '../../../core/admin-api/admin-entity-display.util';
import { CiervoReceiptViewComponent } from '../../../shared/ciervo-receipt-view/ciervo-receipt-view.component';
import { formatAdminMoney } from '../../../core/admin-api/content-status.util';

@Component({
  selector: 'app-admin-receipts',
  standalone: true,
  imports: [CommonModule, FormsModule, CiervoReceiptViewComponent],
  templateUrl: './admin-receipts.component.html',
  styleUrl: './admin-receipts.component.scss',
})
export class AdminReceiptsComponent implements OnInit {
  #api = inject(AdminFinancialService);
  #errors = inject(ApiErrorService);

  loading = signal(false);
  detailLoading = signal(false);
  pdfLoading = signal(false);
  error = signal('');
  items = signal<PaymentReceiptRow[]>([]);
  selected = signal<PaymentReceiptRow | null>(null);
  totalPages = signal(1);

  filters = { page: 1, pageSize: 20, userId: '', userCiervoId: '', businessId: '', paymentIntentId: '' };
  readonly userDisplay = formatUserEntity;
  readonly businessDisplay = formatBusinessEntity;
  readonly receiptUrl = receiptViewUrl;
  readonly formatMoney = formatAdminMoney;

  ngOnInit(): void {
    this.load();
  }

  load(page = this.filters.page): void {
    this.filters.page = page;
    this.loading.set(true);
    this.error.set('');
    this.#api.getAdminReceipts(this.filters).subscribe({
      next: response => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.error.set(response.msg ?? response.message ?? 'No se pudieron cargar recibos.');
          this.items.set([]);
          return;
        }
        this.items.set(extractPagedItems<PaymentReceiptRow>(response));
        this.totalPages.set(extractTotalPages(response));
      },
      error: err => {
        this.loading.set(false);
        this.error.set(this.#errors.getErrorMessage(err));
      },
    });
  }

  openDetail(row: PaymentReceiptRow): void {
    if (!row.id) {
      this.selected.set(row);
      return;
    }
    this.detailLoading.set(true);
    this.error.set('');
    this.#api.getAdminReceipt(row.id).subscribe({
      next: response => {
        this.detailLoading.set(false);
        if (response.status === false || response.success === false) {
          this.error.set(response.msg ?? response.message ?? 'No se pudo cargar el detalle.');
          return;
        }
        this.selected.set((response.value ?? response.data ?? row) as PaymentReceiptRow);
      },
      error: err => {
        this.detailLoading.set(false);
        this.error.set(this.#errors.getErrorMessage(err));
      },
    });
  }

  viewReceipt(row: PaymentReceiptRow): void {
    this.openDetail(row);
  }

  downloadPdf(row: PaymentReceiptRow): void {
    if (!row.id) return;
    this.pdfLoading.set(true);
    this.#api.downloadAdminReceiptPdf(row.id).subscribe({
      next: blob => {
        this.pdfLoading.set(false);
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `recibo-${row.receiptNumber ?? row.id}.pdf`;
        link.click();
        URL.revokeObjectURL(url);
      },
      error: err => {
        this.pdfLoading.set(false);
        this.error.set(this.#errors.getErrorMessage(err));
      },
    });
  }

  printReceipt(): void {
    window.print();
  }

  closeDetail(): void {
    this.selected.set(null);
  }
}
