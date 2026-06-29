import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminFavoritesService } from '../../../core/admin-api/admin-favorites.service';
import { FavoriteBusinessStat, FavoriteStatsSummary } from '../../../core/admin-api/admin-favorites.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';

@Component({
  selector: 'app-favorite-stats',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './favorite-stats.component.html',
  styleUrl: './favorite-stats.component.scss',
})
export class FavoriteStatsComponent implements OnInit {
  #api = inject(AdminFavoritesService);
  #errors = inject(ApiErrorService);

  loading = signal(false);
  error = signal('');
  summary = signal<FavoriteStatsSummary | null>(null);
  ranking = signal<FavoriteBusinessStat[]>([]);

  filters = { country: '', city: '', zone: '', category: '', page: 1, pageSize: 50 };

  ngOnInit(): void {
    this.load();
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
