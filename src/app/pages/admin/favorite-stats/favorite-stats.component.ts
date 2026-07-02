import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminFavoritesService } from '../../../core/admin-api/admin-favorites.service';
import { FavoriteBusinessStat, FavoriteStatsSummary } from '../../../core/admin-api/admin-favorites.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { LocationSelectorComponent } from '../../../shared/locations/location-selector/location-selector.component';
import { BusinessCategoryService } from '../../../services/business-category.service';

@Component({
  selector: 'app-favorite-stats',
  standalone: true,
  imports: [CommonModule, FormsModule, LocationSelectorComponent],
  templateUrl: './favorite-stats.component.html',
  styleUrl: './favorite-stats.component.scss',
})
export class FavoriteStatsComponent implements OnInit {
  #api = inject(AdminFavoritesService);
  #errors = inject(ApiErrorService);
  #categories = inject(BusinessCategoryService);

  loading = signal(false);
  error = signal('');
  summary = signal<FavoriteStatsSummary | null>(null);
  ranking = signal<FavoriteBusinessStat[]>([]);
  readonly categories = this.#categories.categories;

  filters = { country: '', city: '', zone: '', category: '', page: 1, pageSize: 50 };

  ngOnInit(): void {
    this.#categories.load().subscribe();
    this.load();
  }

  onLocationChange(location: { country?: string; state?: string; city?: string }): void {
    this.filters.country = location.country ?? '';
    this.filters.city = location.city ?? '';
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.#api.getStats(this.filters).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudieron cargar estadisticas.');
          return;
        }
        const data = (response.value ?? response.data ?? {}) as FavoriteStatsSummary;
        this.summary.set(data);
        this.ranking.set(Array.isArray(data.items) ? data.items : []);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }
}
