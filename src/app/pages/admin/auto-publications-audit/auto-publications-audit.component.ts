import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminContentAuditService } from '../../../core/admin-api/admin-content-audit.service';
import { extractApiPaged } from '../../../core/admin-api/admin-list.util';
import { AutoPublicationAuditItem } from '../../../core/admin-api/admin-paid-content.models';
import {
  CONTENT_TYPE_OPTIONS,
  CONTENT_PAYMENT_STATUS_OPTIONS,
  contentPaymentStatusClass,
  contentPaymentStatusLabel,
  formatAdminDate,
  formatAdminMoney,
} from '../../../core/admin-api/content-status.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';

@Component({
  selector: 'app-auto-publications-audit',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './auto-publications-audit.component.html',
  styleUrl: './auto-publications-audit.component.scss',
})
export class AutoPublicationsAuditComponent implements OnInit {
  #api = inject(AdminContentAuditService);
  #errors = inject(ApiErrorService);

  readonly contentTypes = CONTENT_TYPE_OPTIONS;
  readonly paymentStatuses = CONTENT_PAYMENT_STATUS_OPTIONS;
  readonly paymentLabel = contentPaymentStatusLabel;
  readonly paymentClass = contentPaymentStatusClass;
  readonly formatDate = formatAdminDate;
  readonly formatMoney = formatAdminMoney;

  loading = signal(false);
  error = signal('');
  items = signal<AutoPublicationAuditItem[]>([]);
  totalPages = signal(1);
  selected = signal<AutoPublicationAuditItem | null>(null);

  filters = {
    page: 1,
    pageSize: 20,
    resourceType: '',
    businessId: '',
    paymentStatus: '',
    fromDate: '',
    toDate: '',
  };

  ngOnInit(): void {
    this.load();
  }

  load(page = this.filters.page): void {
    this.filters.page = page;
    this.loading.set(true);
    this.error.set('');
    this.#api.getAutoPublications(this.filters).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudo cargar auto-publicaciones.');
          this.items.set([]);
          return;
        }
        const paged = extractApiPaged<AutoPublicationAuditItem>(response);
        this.items.set(paged.items);
        this.totalPages.set(paged.totalPages);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  resultMessage(item: AutoPublicationAuditItem): string {
    return String(item.publishResult ?? item.resultMessage ?? item.auditMessage ?? item.message ?? '-');
  }
}
