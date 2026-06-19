import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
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

  private extractCategories(response: ApiResponse<ProductCategory[]> | ProductCategory[]): ProductCategory[] {
    const value = Array.isArray(response)
      ? response
      : response.value ?? response.data ?? [];

    return value
      .filter((item): item is ProductCategory => Boolean(item?.id))
      .filter((item) => item.active !== false);
  }
}
