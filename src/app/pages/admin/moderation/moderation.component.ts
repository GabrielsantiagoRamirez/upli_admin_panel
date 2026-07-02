import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminReviewsService } from '../../../core/admin-api/admin-reviews.service';
import { AdminReviewItem } from '../../../core/admin-api/admin-reviews.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { formatAdminDate } from '../../../core/admin-api/content-status.util';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-admin-moderation',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './moderation.component.html',
  styleUrl: './moderation.component.scss',
})
export class AdminModerationComponent implements OnInit {
  #reviewsService = inject(AdminReviewsService);
  #apiErrorService = inject(ApiErrorService);
  #alertService = inject(AlertService);

  readonly formatDate = formatAdminDate;

  loading = signal(false);
  actionLoading = signal(false);
  error = signal('');
  pendingReviews = signal<AdminReviewItem[]>([]);
  totalPages = signal(1);
  total = signal(0);

  filters = { status: 'pending', page: 1, pageSize: 20, businessId: '' };

  ngOnInit(): void {
    this.load();
  }

  load(page = this.filters.page): void {
    this.loading.set(true);
    this.error.set('');
    this.filters.page = page;
    this.#reviewsService.getAdminReviews({
      status: this.filters.status,
      page: this.filters.page,
      pageSize: this.filters.pageSize,
      businessId: this.filters.businessId.trim() || undefined,
    }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudieron cargar reseñas.');
          this.pendingReviews.set([]);
          return;
        }
        const data = response.value ?? response.data ?? {};
        this.pendingReviews.set(Array.isArray(data.items) ? data.items : []);
        this.totalPages.set(data.totalPages ?? 1);
        this.total.set(data.total ?? this.pendingReviews().length);
        if (this.pendingReviews().length === 0) {
          this.error.set(this.filters.status === 'pending'
            ? 'No hay reseñas pendientes de moderacion.'
            : 'No hay reseñas con los filtros seleccionados.');
        }
      },
      error: err => {
        this.error.set(this.#apiErrorService.getErrorMessage(err));
        this.pendingReviews.set([]);
      },
    });
  }

  moderate(reviewId: number | string, status: 'active' | 'hidden'): void {
    if (!confirm(status === 'active' ? 'Aprobar esta reseña.' : 'Ocultar esta reseña.')) return;
    this.actionLoading.set(true);
    this.#reviewsService.moderateReview(reviewId, { status }).pipe(
      finalize(() => this.actionLoading.set(false)),
    ).subscribe({
      next: response => {
        if (response.status === false) {
          this.#alertService.displayError(response.msg ?? 'No se pudo moderar la reseña.');
          return;
        }
        this.#alertService.displaySuccess(status === 'active' ? 'Reseña aprobada.' : 'Reseña ocultada.');
        this.load();
      },
      error: err => this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err)),
    });
  }

  reviewText(review: AdminReviewItem): string {
    return review.comment?.trim() || 'Sin comentario';
  }

  reviewerName(review: AdminReviewItem): string {
    return review.userDisplayName ?? review.userName ?? 'Cliente';
  }

  stars(rating: number | undefined): string {
    const value = Math.max(0, Math.min(5, Math.round(Number(rating ?? 0))));
    return '★'.repeat(value) + '☆'.repeat(5 - value);
  }
}
