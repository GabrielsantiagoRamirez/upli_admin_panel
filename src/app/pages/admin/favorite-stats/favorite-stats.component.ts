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

  filters = { country: '', city: '', zone: '', categoryId: '', page: 1, pageSize: 50 };
  readonly zoneOptions = ['Centro', 'Norte', 'Sur', 'Oriente', 'Occidente', 'Zona rosa', 'Industrial', 'Comercial'];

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
          const msg =
            response.errorCode === 'FAVORITES_QUERY_ERROR'
              ? (response.msg ?? 'No se pudieron cargar estadísticas de favoritos.')
              : (response.msg ?? 'No se pudieron cargar estadisticas.');
          this.error.set(msg);
          this.summary.set(null);
          this.ranking.set([]);
          return;
        }
        const data = (response.value ?? response.data ?? {}) as FavoriteStatsSummary;
        const rows = Array.isArray(data.topBusinesses)
          ? data.topBusinesses
          : Array.isArray(data.items)
            ? data.items
            : [];
        this.summary.set({
          ...data,
          businessCount: data.uniqueBusinesses ?? data.businessCount ?? rows.length,
        });
        this.ranking.set(
          rows.map(row => ({
            ...row,
            totalFavorites: row.favoriteCount ?? row.totalFavorites ?? 0,
          })),
        );
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }
}
