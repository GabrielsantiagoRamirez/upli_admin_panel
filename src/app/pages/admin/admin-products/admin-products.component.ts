import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminProductsService } from '../../../core/admin-api/admin-products.service';
import { extractApiPaged } from '../../../core/admin-api/admin-list.util';
import { AdminProductRow } from '../../../core/admin-api/admin-paid-content.models';
import {
  contentResourceStatusClass,
  contentResourceStatusLabel,
  formatAdminDate,
} from '../../../core/admin-api/content-status.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';
import { AdminEntitySearchComponent, EntitySearchSelection } from '../../../shared/admin-entity-search/admin-entity-search.component';
import { formatBusinessEntity } from '../../../core/admin-api/admin-entity-display.util';

@Component({
  selector: 'app-admin-products',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AdminEntitySearchComponent],
  templateUrl: './admin-products.component.html',
  styleUrl: './admin-products.component.scss',
})
export class AdminProductsComponent implements OnInit {
  #api = inject(AdminProductsService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);

  readonly resourceLabel = contentResourceStatusLabel;
  readonly resourceClass = contentResourceStatusClass;
  readonly formatDate = formatAdminDate;
  readonly businessDisplay = formatBusinessEntity;

  loading = signal(false);
  error = signal('');
  items = signal<AdminProductRow[]>([]);
  totalPages = signal(1);
  selected = signal<AdminProductRow | null>(null);

  filters = {
    page: 1,
    pageSize: 20,
    businessId: '',
    businessCiervoId: '',
    q: '',
    status: '',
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
          this.error.set(response.msg ?? 'No se pudieron cargar productos.');
          this.items.set([]);
          return;
        }
        const paged = extractApiPaged<AdminProductRow>(response);
        this.items.set(paged.items);
        this.totalPages.set(paged.totalPages);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  openDetail(item: AdminProductRow): void {
    if (!item.id) {
      this.selected.set(item);
      return;
    }
    this.#api.getById(item.id).subscribe({
      next: response => this.selected.set((response.value ?? response.data ?? item) as AdminProductRow),
      error: () => this.selected.set(item),
    });
  }

  suspend(item: AdminProductRow): void {
    const reason = prompt('Motivo de suspensión:');
    if (!item.id || !reason?.trim()) return;
    this.#api.suspend(item.id, reason.trim()).subscribe({
      next: () => this.afterAction('Producto suspendido.'),
      error: err => this.#alerts.displayError(this.#errors.getErrorMessage(err)),
    });
  }

  reactivate(item: AdminProductRow): void {
    if (!item.id || !confirm('¿Reactivar este producto?')) return;
    this.#api.reactivate(item.id).subscribe({
      next: () => this.afterAction('Producto reactivado.'),
      error: err => this.#alerts.displayError(this.#errors.getErrorMessage(err)),
    });
  }

  hide(item: AdminProductRow): void {
    const reason = prompt('Motivo para ocultar (opcional):') ?? '';
    if (!item.id || !confirm('¿Ocultar este producto del catálogo público?')) return;
    this.#api.hide(item.id, reason.trim() || undefined).subscribe({
      next: () => this.afterAction('Producto ocultado.'),
      error: err => this.#alerts.displayError(this.#errors.getErrorMessage(err)),
    });
  }

  private afterAction(message: string): void {
    this.#alerts.displaySuccess(message);
    this.selected.set(null);
    this.load();
  }
}
