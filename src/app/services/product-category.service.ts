import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable } from 'rxjs';
import { ApiResponse } from '../core/admin-api/api-response.models';
import { buildApiUrl } from '../core/admin-api/api-url.util';
import { ProductCategory } from '../interfaces/product-category';

@Injectable({
  providedIn: 'root',
})
export class ProductCategoryService {
  #http = inject(HttpClient);

  getByBusinessCategory(businessCategoryId: number | string): Observable<ProductCategory[]> {
    const params = new HttpParams().set('businessCategoryId', String(businessCategoryId));
    return this.#http
      .get<ApiResponse<ProductCategory[]> | ProductCategory[]>(buildApiUrl('product-categories'), { params })
      .pipe(map((response) => this.extractCategories(response)));
  }

  /** Subcategorías marketplace: alias público + fallback admin. */
  getSubcategories(categoryId: number | string): Observable<ProductCategory[]> {
    return this.#http
      .get<ApiResponse<ProductCategory[]> | ProductCategory[]>(
        buildApiUrl(`categories/${categoryId}/subcategories`)
      )
      .pipe(
        map((response) => this.extractCategories(response)),
        catchError(() => this.getByBusinessCategory(categoryId))
      );
  }

  private extractCategories(response: ApiResponse<ProductCategory[]> | ProductCategory[]): ProductCategory[] {
    const value = Array.isArray(response)
      ? response
      : response.value ?? response.data ?? [];

    const items = Array.isArray(value)
      ? value
      : value && typeof value === 'object' && Array.isArray((value as { items?: ProductCategory[] }).items)
        ? (value as { items: ProductCategory[] }).items
        : [];

    return items
      .filter((item): item is ProductCategory => Boolean(item?.id))
      .filter((item) => item.active !== false)
      .sort((left, right) => {
        const leftOther = left.code === 'otro' || left.name?.toLowerCase() === 'otro';
        const rightOther = right.code === 'otro' || right.name?.toLowerCase() === 'otro';
        if (leftOther !== rightOther) return leftOther ? 1 : -1;
        return left.name.localeCompare(right.name, 'es');
      });
  }
}
