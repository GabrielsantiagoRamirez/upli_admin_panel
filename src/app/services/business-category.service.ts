import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, map, of, tap } from 'rxjs';
import { BusinessCategory } from '../interfaces/business-category';
import { buildApiUrl } from '../core/admin-api/api-url.util';

interface BusinessCategoryResponse {
  status?: boolean;
  value?: BusinessCategory[];
  data?: BusinessCategory[];
}

@Injectable({
  providedIn: 'root',
})
export class BusinessCategoryService {
  private readonly http = inject(HttpClient);
  private readonly fallbackCategories: BusinessCategory[] = [
    { id: 1, code: 'bar', name: 'Bar', active: true },
    { id: 101, code: 'hoteles', name: 'Hoteles', active: true },
    { id: 102, code: 'restaurantes', name: 'Restaurantes', active: true },
    { id: 103, code: 'bares', name: 'Bares', active: true },
    { id: 104, code: 'discotecas', name: 'Discotecas', active: true },
    { id: 105, code: 'licorerias', name: 'Licorerias', active: true },
    { id: 106, code: 'farmacias', name: 'Farmacias', active: true },
    { id: 107, code: 'turismo', name: 'Turismo', active: true },
    { id: 108, code: 'transporte', name: 'Transporte', active: true },
  ];

  readonly categories = signal<BusinessCategory[]>(this.fallbackCategories);

  load() {
    return this.http
      .get<BusinessCategoryResponse | BusinessCategory[]>(buildApiUrl('business-categories'))
      .pipe(
        map((response) => this.extractCategories(response)),
        tap((categories) => this.categories.set(categories)),
        catchError(() => of(this.categories()))
      );
  }

  getName(categoryId?: number | null): string {
    if (categoryId === undefined || categoryId === null) return 'Sin categoria';
    return this.categories().find((category) => category.id === Number(categoryId))?.name ?? 'Sin categoria';
  }

  private extractCategories(response: BusinessCategoryResponse | BusinessCategory[]): BusinessCategory[] {
    const categories = Array.isArray(response)
      ? response
      : response.value ?? response.data ?? [];

    const activeCategories = categories.filter((category) => category.active !== false);
    return activeCategories.length ? activeCategories : this.fallbackCategories;
  }
}
