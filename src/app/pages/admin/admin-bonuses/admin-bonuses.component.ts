import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminBonusesService } from '../../../core/admin-api/admin-bonuses.service';
import {
  BONUS_STATUSES,
  BONUS_TYPES,
  Bonus,
  bonusStatusLabel,
  bonusTypeLabel,
} from '../../../core/admin-api/admin-bonuses.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { extractPagedItems } from '../../../core/admin-api/paged-response.util';
import { AdminEntitySearchComponent, EntitySearchSelection } from '../../../shared/admin-entity-search/admin-entity-search.component';
import { LocationSelectorComponent } from '../../../shared/locations/location-selector/location-selector.component';
import { LocationFields } from '../../../shared/locations/location-value.models';
import { formatBusinessEntity } from '../../../core/admin-api/admin-entity-display.util';

@Component({
  selector: 'app-admin-bonuses',
  standalone: true,
  imports: [CommonModule, FormsModule, AdminEntitySearchComponent, LocationSelectorComponent],
  templateUrl: './admin-bonuses.component.html',
  styleUrl: './admin-bonuses.component.scss',
})
export class AdminBonusesComponent implements OnInit {
  #api = inject(AdminBonusesService);
  #errors = inject(ApiErrorService);

  readonly types = BONUS_TYPES;
  readonly statuses = BONUS_STATUSES;
  readonly typeLabel = bonusTypeLabel;
  readonly statusLabel = bonusStatusLabel;
  readonly businessDisplay = formatBusinessEntity;

  loading = signal(false);
  error = signal('');
  items = signal<Bonus[]>([]);

  filters = {
    page: 1,
    pageSize: 30,
    businessId: '',
    businessCiervoId: '',
    status: '',
    city: '',
    country: '',
    zone: '',
    type: '',
  };

  ngOnInit(): void {
    this.load();
  }

  onBusinessPicked(selection: EntitySearchSelection): void {
    this.filters.businessId = selection.id ?? '';
    this.filters.businessCiervoId = selection.ciervoId ?? '';
  }

  onLocationChange(location: LocationFields): void {
    this.filters.country = location.country;
    this.filters.city = location.city;
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.#api.listAdminBonuses(this.filters).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudieron cargar bonos.');
          this.items.set([]);
          return;
        }
        this.items.set(extractPagedItems<Bonus>(response));
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  formatDate(value: unknown): string {
    if (!value) return '-';
    const date = new Date(String(value));
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('es-CO');
  }
}
