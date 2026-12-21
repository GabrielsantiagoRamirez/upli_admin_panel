import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminProductCommissionsService } from '../../../core/admin-api/admin-product-commissions.service';
import { extractApiPaged } from '../../../core/admin-api/admin-list.util';
import { ProductCommissionRow, ProductSaleRow } from '../../../core/admin-api/admin-paid-content.models';
import { formatAdminDate, formatAdminMoney } from '../../../core/admin-api/content-status.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';

type Tab = 'commissions' | 'sales';

@Component({
  selector: 'app-product-commissions',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './product-commissions.component.html',
  styleUrl: './product-commissions.component.scss',
})
export class ProductCommissionsComponent implements OnInit {
  #api = inject(AdminProductCommissionsService);
  #errors = inject(ApiErrorService);
  #route = inject(ActivatedRoute);

  readonly formatDate = formatAdminDate;
  readonly formatMoney = formatAdminMoney;

  tab = signal<Tab>('commissions');
  loading = signal(false);
  error = signal('');
  commissions = signal<ProductCommissionRow[]>([]);
  sales = signal<ProductSaleRow[]>([]);
  totalPages = signal(1);

  filters = {
    page: 1,
    pageSize: 20,
    businessId: '',
    productId: '',
    fromDate: '',
    toDate: '',
  };

  ngOnInit(): void {
    const qp = this.#route.snapshot.queryParamMap;
    this.filters.businessId = qp.get('businessId') ?? '';
    this.filters.productId = qp.get('productId') ?? '';
    this.load();
  }

  setTab(tab: Tab): void {
    this.tab.set(tab);
    this.filters.page = 1;
    this.load();
  }

  load(page = this.filters.page): void {
    this.filters.page = page;
    this.loading.set(true);
    this.error.set('');
    const request$ = this.tab() === 'commissions'
      ? this.#api.getCommissions(this.filters)
      : this.#api.getSales(this.filters);

    request$.pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudieron cargar los datos.');
          this.commissions.set([]);
          this.sales.set([]);
          return;
        }
        if (this.tab() === 'commissions') {
          const paged = extractApiPaged<ProductCommissionRow>(response);
          this.commissions.set(paged.items);
          this.totalPages.set(paged.totalPages);
        } else {
          const paged = extractApiPaged<ProductSaleRow>(response);
          this.sales.set(paged.items);
          this.totalPages.set(paged.totalPages);
        }
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }
}
