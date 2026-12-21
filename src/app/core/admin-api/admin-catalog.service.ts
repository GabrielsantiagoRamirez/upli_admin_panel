import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ApiResponse } from './api-response.models';
import {
  DiscountPayload,
  ProductPayload,
  PromotionPayload,
  ServicePayload,
} from './admin-catalog.models';
import { buildApiUrl } from './api-url.util';

@Injectable({
  providedIn: 'root',
})
export class AdminCatalogService {
  #http = inject(HttpClient);

  getGlobalServices(filters: Record<string, string | number | undefined> = {}) {
    return this.listAdminCatalog('admin/services', filters);
  }

  getGlobalProducts(filters: Record<string, string | number | undefined> = {}) {
    return this.listAdminCatalog('admin/products', filters);
  }

  getGlobalPromotions(filters: Record<string, string | number | undefined> = {}) {
    return this.listAdminCatalog('admin/promotions', filters);
  }

  getGlobalDiscounts(filters: Record<string, string | number | undefined> = {}) {
    return this.listAdminCatalog('admin/discounts', filters);
  }

  getGlobalEvents(filters: Record<string, string | number | undefined> = {}) {
    return this.listAdminCatalog('admin/events', filters);
  }

  private listAdminCatalog(path: string, filters: Record<string, string | number | undefined>) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl(path), { params: this.toParams(filters) });
  }

  getServices(businessId: number | string) {
    return this.#http.get<ApiResponse<unknown[]>>(
      buildApiUrl(`businesses/${businessId}/services`)
    );
  }

  getProducts(businessId: number | string) {
    return this.#http.get<ApiResponse<unknown[]>>(
      buildApiUrl(`businesses/${businessId}/products`)
    );
  }

  getPromotions(businessId: number | string) {
    return this.#http.get<ApiResponse<unknown[]>>(
      buildApiUrl(`businesses/${businessId}/promotions`)
    );
  }

  getDiscounts(businessId: number | string) {
    return this.#http.get<ApiResponse<unknown[]>>(
      buildApiUrl(`businesses/${businessId}/discounts`)
    );
  }

  createProduct(businessId: number | string, payload: ProductPayload) {
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${businessId}/products`),
      payload
    );
  }

  updateProduct(
    businessId: number | string,
    productId: number | string,
    payload: ProductPayload
  ) {
    return this.#http.put<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${businessId}/products/${productId}`),
      payload
    );
  }

  deleteProduct(businessId: number | string, productId: number | string) {
    return this.#http.delete<ApiResponse<void>>(
      buildApiUrl(`businesses/${businessId}/products/${productId}`)
    );
  }

  createService(businessId: number | string, payload: ServicePayload) {
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${businessId}/services`),
      payload
    );
  }

  updateService(
    businessId: number | string,
    serviceId: number | string,
    payload: ServicePayload
  ) {
    return this.#http.put<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${businessId}/services/${serviceId}`),
      payload
    );
  }

  deleteService(businessId: number | string, serviceId: number | string) {
    return this.#http.delete<ApiResponse<void>>(
      buildApiUrl(`businesses/${businessId}/services/${serviceId}`)
    );
  }

  createDiscount(businessId: number | string, payload: DiscountPayload) {
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${businessId}/discounts`),
      payload
    );
  }

  updateDiscount(
    businessId: number | string,
    discountId: number | string,
    payload: DiscountPayload
  ) {
    return this.#http.put<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${businessId}/discounts/${discountId}`),
      payload
    );
  }

  deleteDiscount(businessId: number | string, discountId: number | string) {
    return this.#http.delete<ApiResponse<void>>(
      buildApiUrl(`businesses/${businessId}/discounts/${discountId}`)
    );
  }

  createPromotion(businessId: number | string, payload: PromotionPayload) {
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${businessId}/promotions`),
      payload
    );
  }

  updatePromotion(
    businessId: number | string,
    promotionId: number | string,
    payload: PromotionPayload
  ) {
    return this.#http.put<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${businessId}/promotions/${promotionId}`),
      payload
    );
  }

  deletePromotion(businessId: number | string, promotionId: number | string) {
    return this.#http.delete<ApiResponse<void>>(
      buildApiUrl(`businesses/${businessId}/promotions/${promotionId}`)
    );
  }

  private toParams(filters: Record<string, string | number | undefined>): HttpParams {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        params = params.set(key, String(value));
      }
    });
    return params;
  }
}
