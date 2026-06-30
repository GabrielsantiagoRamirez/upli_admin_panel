import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminContentAuditService } from '../../../core/admin-api/admin-content-audit.service';
import { extractApiPaged } from '../../../core/admin-api/admin-list.util';
import { BusinessContentAuditItem } from '../../../core/admin-api/admin-paid-content.models';
import {
  CONTENT_PAYMENT_STATUS_OPTIONS,
  CONTENT_RESOURCE_STATUS_OPTIONS,
  CONTENT_TYPE_OPTIONS,
  contentPaymentStatusClass,
  contentPaymentStatusLabel,
  contentResourceStatusClass,
  contentResourceStatusLabel,
  formatAdminDate,
  publicationBadgeClass,
  publicationBadgeLabel,
} from '../../../core/admin-api/content-status.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';

@Component({
  selector: 'app-content-audit',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './content-audit.component.html',
  styleUrl: './content-audit.component.scss',
})
export class ContentAuditComponent implements OnInit {
  #api = inject(AdminContentAuditService);
  #errors = inject(ApiErrorService);

  readonly contentTypes = CONTENT_TYPE_OPTIONS;
  readonly resourceStatuses = CONTENT_RESOURCE_STATUS_OPTIONS;
  readonly paymentStatuses = CONTENT_PAYMENT_STATUS_OPTIONS;
  readonly paymentLabel = contentPaymentStatusLabel;
  readonly paymentClass = contentPaymentStatusClass;
  readonly resourceLabel = contentResourceStatusLabel;
  readonly resourceClass = contentResourceStatusClass;
  readonly publicationLabel = publicationBadgeLabel;
  readonly publicationClass = publicationBadgeClass;
  readonly formatDate = formatAdminDate;

  loading = signal(false);
  error = signal('');
  items = signal<BusinessContentAuditItem[]>([]);
  totalPages = signal(1);
  selected = signal<BusinessContentAuditItem | null>(null);

  filters = {
    page: 1,
    pageSize: 20,
    contentType: '',
    businessId: '',
    resourceStatus: '',
    paymentStatus: '',
    isAutoPublished: '',
    fromDate: '',
    toDate: '',
    city: '',
    country: '',
  };

  ngOnInit(): void {
    this.load();
  }

  load(page = this.filters.page): void {
    this.filters.page = page;
    this.loading.set(true);
    this.error.set('');
    this.#api.getBusinessContentAudit(this.filters).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudo cargar la auditoría de contenido.');
          this.items.set([]);
          return;
        }
        const paged = extractApiPaged<BusinessContentAuditItem>(response);
        this.items.set(paged.items);
        this.totalPages.set(paged.totalPages);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  openDetail(item: BusinessContentAuditItem): void {
    this.selected.set(item);
  }

  itemTitle(item: BusinessContentAuditItem): string {
    return String(item.name ?? item.title ?? '-');
  }

  itemType(item: BusinessContentAuditItem): string {
    return String(item.contentType ?? item.resourceType ?? '-');
  }
}
