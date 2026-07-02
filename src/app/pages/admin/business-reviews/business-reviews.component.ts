import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { BusinessOwnerInsightsService } from '../../../core/admin-api/business-owner-insights.service';
import { BusinessReview } from '../../../core/admin-api/business-owner-insights.models';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { formatAdminDate } from '../../../core/admin-api/content-status.util';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-business-reviews',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './business-reviews.component.html',
  styleUrl: './business-reviews.component.scss',
})
export class BusinessReviewsComponent implements OnInit {
  #api = inject(BusinessOwnerInsightsService);
  #context = inject(BusinessContextService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);
  #route = inject(ActivatedRoute);

  readonly formatDate = formatAdminDate;

  loading = signal(false);
  saving = signal(false);
  error = signal('');
  items = signal<BusinessReview[]>([]);
  averageRating = signal<number | null>(null);
  totalReviews = signal(0);
  totalPages = signal(1);
  selectedReview = signal<BusinessReview | null>(null);
  responseText = '';

  filters = { page: 1, pageSize: 20, status: 'all' };
  businessId = '';

  ngOnInit(): void {
    this.businessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#context.activeBusinessId() ?? '';
    if (this.businessId) this.#context.setSelectedBusinessId(this.businessId);
    this.load();
  }

  load(page = this.filters.page): void {
    if (!this.businessId) {
      this.error.set('Selecciona un negocio para ver reseñas.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.filters.page = page;
    const status = this.filters.status === 'all' ? '' : this.filters.status;
    this.#api.getReviews(this.businessId, { ...this.filters, status })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: response => {
          if (response.status === false) {
            this.error.set(response.msg ?? 'No se pudieron cargar reseñas.');
            return;
          }
          const data = response.value ?? response.data ?? {};
          this.items.set(Array.isArray(data.items) ? data.items : []);
          this.averageRating.set(typeof data.averageRating === 'number' ? data.averageRating : null);
          this.totalReviews.set(data.totalReviews ?? this.items().length);
          this.totalPages.set(data.totalPages ?? 1);
        },
        error: err => this.error.set(this.#errors.getErrorMessage(err)),
      });
  }

  selectReview(review: BusinessReview): void {
    this.selectedReview.set(review);
    this.responseText = review.response ?? review.businessResponse ?? '';
  }

  respond(): void {
    const review = this.selectedReview();
    if (!review?.id || !this.responseText.trim()) return;
    this.saving.set(true);
    this.#api.respondToReview(this.businessId, review.id, this.responseText.trim())
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: response => {
          if (response.status === false) {
            this.#alerts.displayError(response.msg ?? 'No se pudo enviar la respuesta.');
            return;
          }
          this.#alerts.displaySuccess('Respuesta publicada.');
          this.selectedReview.set(null);
          this.responseText = '';
          this.load();
        },
        error: err => this.#alerts.displayError(this.#errors.getErrorMessage(err)),
      });
  }

  stars(rating: number | undefined): string {
    const value = Math.max(0, Math.min(5, Math.round(Number(rating ?? 0))));
    return '★'.repeat(value) + '☆'.repeat(5 - value);
  }

  statusLabel(status: string | undefined): string {
    const key = String(status ?? '').toLowerCase();
    const labels: Record<string, string> = {
      active: 'Publicada',
      approved: 'Publicada',
      pending: 'Pendiente',
      hidden: 'Oculta',
      rejected: 'Rechazada',
    };
    return labels[key] ?? (status ? String(status) : '-');
  }
}
