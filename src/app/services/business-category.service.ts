import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, map, of, tap } from 'rxjs';
import {
  BusinessCategory,
  BusinessCategoryGroup,
  ExperienceBucket,
} from '../interfaces/business-category';
import { buildApiUrl } from '../core/admin-api/api-url.util';

interface BusinessCategoryResponse {
  status?: boolean;
  value?: BusinessCategory[];
  data?: BusinessCategory[];
}

const BUCKET_ORDER: ExperienceBucket[] = ['day', 'night', '24h'];

const BUCKET_LABELS: Record<ExperienceBucket, string> = {
  day: 'Dia',
  night: 'Noche',
  '24h': '24 horas',
};

@Injectable({
  providedIn: 'root',
})
export class BusinessCategoryService {
  private readonly http = inject(HttpClient);
  private readonly fallbackCategories: BusinessCategory[] = [
    { id: 1, code: 'bar', name: 'Bar', active: true, experienceBucket: 'night' },
    { id: 101, code: 'hoteles', name: 'Hoteles', active: true, experienceBucket: '24h' },
    { id: 102, code: 'restaurantes', name: 'Restaurantes', active: true, experienceBucket: 'day' },
    { id: 103, code: 'bares', name: 'Bares', active: true, experienceBucket: 'night' },
    { id: 104, code: 'discotecas', name: 'Discotecas', active: true, experienceBucket: 'night' },
    { id: 105, code: 'licorerias', name: 'Licorerias', active: true, experienceBucket: 'night' },
    { id: 106, code: 'farmacias', name: 'Farmacias', active: true, experienceBucket: '24h' },
    { id: 107, code: 'turismo', name: 'Turismo', active: true, experienceBucket: 'day' },
    { id: 108, code: 'transporte', name: 'Transporte', active: true, experienceBucket: '24h' },
  ];

  readonly categories = signal<BusinessCategory[]>(this.fallbackCategories);
  readonly categoryGroups = computed(() => this.groupByBucket(this.categories()));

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

  getById(categoryId?: number | null): BusinessCategory | undefined {
    if (categoryId === undefined || categoryId === null) return undefined;
    return this.categories().find((category) => category.id === Number(categoryId));
  }

  getBucket(categoryId?: number | null): ExperienceBucket | null {
    const category = this.getById(categoryId);
    return category ? this.normalizeBucket(category.experienceBucket) : null;
  }

  getBucketLabel(bucket?: ExperienceBucket | string | null): string {
    const normalized = this.normalizeBucket(bucket);
    return normalized ? BUCKET_LABELS[normalized] : '';
  }

  normalizeBucket(value?: ExperienceBucket | string | null): ExperienceBucket | null {
    if (!value) return null;
    const raw = String(value).trim().toLowerCase();
    if (raw === 'day' || raw === 'dia' || raw === 'día') return 'day';
    if (raw === 'night' || raw === 'noche') return 'night';
    if (
      raw === '24h' ||
      raw === '24' ||
      raw === 'allday' ||
      raw === 'all_day' ||
      raw === 'all-day' ||
      raw === 'twentyfour' ||
      raw === '24horas' ||
      raw === '24_horas'
    ) {
      return '24h';
    }
    return null;
  }

  private groupByBucket(categories: BusinessCategory[]): BusinessCategoryGroup[] {
    const buckets = new Map<ExperienceBucket, BusinessCategory[]>();
    const ungrouped: BusinessCategory[] = [];

    for (const category of categories) {
      const bucket = this.normalizeBucket(category.experienceBucket);
      if (!bucket) {
        ungrouped.push(category);
        continue;
      }
      const list = buckets.get(bucket) ?? [];
      list.push(category);
      buckets.set(bucket, list);
    }

    const groups: BusinessCategoryGroup[] = BUCKET_ORDER
      .filter((bucket) => (buckets.get(bucket)?.length ?? 0) > 0)
      .map((bucket) => ({
        bucket,
        label: BUCKET_LABELS[bucket],
        items: buckets.get(bucket) ?? [],
      }));

    if (ungrouped.length) {
      groups.push({
        bucket: 'other',
        label: 'Otras',
        items: ungrouped,
      });
    }

    return groups.length
      ? groups
      : [{ bucket: 'day', label: 'Categorias', items: categories }];
  }

  private extractCategories(response: BusinessCategoryResponse | BusinessCategory[]): BusinessCategory[] {
    const categories = Array.isArray(response)
      ? response
      : response.value ?? response.data ?? [];

    const normalized = categories.map((category) => ({
      ...category,
      experienceBucket: this.normalizeBucket(category.experienceBucket) ?? category.experienceBucket ?? null,
    }));

    const activeCategories = normalized.filter((category) => category.active !== false);
    return activeCategories.length ? activeCategories : this.fallbackCategories;
  }
}
