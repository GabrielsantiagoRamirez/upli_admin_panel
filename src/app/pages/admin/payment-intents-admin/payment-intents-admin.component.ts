import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminPaymentIntentsService } from '../../../core/admin-api/admin-payment-intents.service';
import { extractApiPaged } from '../../../core/admin-api/admin-list.util';
import { AdminPaymentIntentSummary } from '../../../core/admin-api/admin-paid-content.models';
import {
  CONTENT_PAYMENT_STATUS_OPTIONS,
  CONTENT_TYPE_OPTIONS,
  contentPaymentStatusClass,
  contentPaymentStatusLabel,
  contentResourceStatusClass,
  contentResourceStatusLabel,
  formatAdminDate,
  formatAdminMoney,
} from '../../../core/admin-api/content-status.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AdminEntitySearchComponent, EntitySearchSelection } from '../../../shared/admin-entity-search/admin-entity-search.component';
import { formatBusinessEntity } from '../../../core/admin-api/admin-entity-display.util';

@Component({
  selector: 'app-payment-intents-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, AdminEntitySearchComponent],
  templateUrl: './payment-intents-admin.component.html',
  styleUrl: './payment-intents-admin.component.scss',
})
export class PaymentIntentsAdminComponent implements OnInit {
  #api = inject(AdminPaymentIntentsService);
  #errors = inject(ApiErrorService);

  readonly contentTypes = CONTENT_TYPE_OPTIONS;
  readonly paymentStatuses = CONTENT_PAYMENT_STATUS_OPTIONS;
  readonly paymentLabel = contentPaymentStatusLabel;
  readonly paymentClass = contentPaymentStatusClass;
  readonly resourceLabel = contentResourceStatusLabel;
  readonly resourceClass = contentResourceStatusClass;
  readonly formatDate = formatAdminDate;
  readonly formatMoney = formatAdminMoney;
  readonly businessDisplay = formatBusinessEntity;

  loading = signal(false);
  error = signal('');
  items = signal<AdminPaymentIntentSummary[]>([]);
  totalPages = signal(1);
  selected = signal<AdminPaymentIntentSummary | null>(null);
  detailLoading = signal(false);

  filters = {
    page: 1,
    pageSize: 20,
    resourceType: '',
    status: '',
    businessId: '',
    businessCiervoId: '',
    resourceId: '',
    fromDate: '',
    toDate: '',
  };

  ngOnInit(): void {
    this.load();
  }

  onBusinessPicked(selection: EntitySearchSelection): void {
    this.filters.businessId = selection.id ?? '';
    this.filters.businessCiervoId = selection.ciervoId ?? '';
  }

  load(page = this.filters.page): void {
    this.filters.page = page;
    this.loading.set(true);
    this.error.set('');
    this.#api.list(this.filters).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudieron cargar payment intents.');
          this.items.set([]);
          return;
        }
        const paged = extractApiPaged<AdminPaymentIntentSummary>(response);
        this.items.set(paged.items);
        this.totalPages.set(paged.totalPages);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  openDetail(item: AdminPaymentIntentSummary): void {
    const id = item.paymentIntentId ?? item.id;
    if (!id) {
      this.selected.set(item);
      return;
    }
    this.detailLoading.set(true);
    this.#api.getById(id).pipe(finalize(() => this.detailLoading.set(false))).subscribe({
      next: response => this.selected.set((response.value ?? response.data ?? item) as AdminPaymentIntentSummary),
      error: () => this.selected.set(item),
    });
  }

  intentId(item: AdminPaymentIntentSummary): string | number | undefined {
    return item.paymentIntentId ?? item.id;
  }
}
