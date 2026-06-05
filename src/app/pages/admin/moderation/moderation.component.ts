import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminReviewsService } from '../../../core/admin-api/admin-reviews.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-admin-moderation',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './moderation.component.html',
  styleUrl: './moderation.component.scss',
})
export class AdminModerationComponent {
  #reviewsService = inject(AdminReviewsService);
  #apiErrorService = inject(ApiErrorService);
  #alertService = inject(AlertService);

  loading = signal<boolean>(false);
  error = signal<string>('');
  pendingReviews = signal<Array<{ id: number | string; text: string }>>([]);

  constructor() {
    this.error.set(
      'No existe endpoint GET para listar reseñas pendientes en la capa admin actual.'
    );
  }

  moderate(reviewId: number | string, decision: 'approved' | 'rejected') {
    this.loading.set(true);
    this.#reviewsService.moderateReview(reviewId, { decision }).subscribe({
      next: () => {
        this.loading.set(false);
        this.pendingReviews.update((list) => list.filter((x) => x.id !== reviewId));
        this.#alertService.displaySuccess('Reseña moderada correctamente.');
      },
      error: (err) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }
}
