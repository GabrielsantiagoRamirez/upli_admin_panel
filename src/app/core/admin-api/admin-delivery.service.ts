import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import { AssignDeliveryResponse, CreateDeliveryOrderRequest, DeliveryOrder, DeliveryProfile, PaginatedDeliveryOrders } from './admin-delivery.models';

export type DeliveryRecord = Record<string, unknown>;

@Injectable({ providedIn: 'root' })
export class AdminDeliveryService {
  #http = inject(HttpClient);

  getApplications() {
    return this.#http.get<ApiResponse<DeliveryRecord[]>>(buildApiUrl('admin/delivery/applications'));
  }
  getApplication(id: string | number) {
    return this.#http.get<ApiResponse<DeliveryRecord>>(buildApiUrl(`admin/delivery/${id}`));
  }
  approve(id: string | number) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/delivery/${id}/approve`), {});
  }
  reject(id: string | number) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/delivery/${id}/reject`), {});
  }
  suspend(id: string | number) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/delivery/${id}/suspend`), {});
  }
  getAvailable(businessId: string | number) {
    return this.#http.get<ApiResponse<DeliveryProfile[]>>(buildApiUrl(`businesses/${businessId}/delivery/available`));
  }
  createOrder(businessId: string | number, request: CreateDeliveryOrderRequest) {
    return this.#http.post<ApiResponse<DeliveryOrder>>(buildApiUrl(`businesses/${businessId}/orders`), request);
  }
  getOrders(businessId: string | number, page = 1, pageSize = 50) {
    const params = { page, pageSize };
    return this.#http.get<ApiResponse<PaginatedDeliveryOrders | DeliveryOrder[]>>(buildApiUrl(`businesses/${businessId}/orders`), { params });
  }
  getOrder(businessId: string | number, orderId: string | number) {
    return this.#http.get<ApiResponse<DeliveryOrder>>(buildApiUrl(`businesses/${businessId}/orders/${orderId}`));
  }
  assignDelivery(businessId: string | number, orderId: string | number, deliveryProfileId: number) {
    return this.#http.post<ApiResponse<AssignDeliveryResponse>>(buildApiUrl(`businesses/${businessId}/orders/${orderId}/assign-delivery`), { deliveryProfileId });
  }
  confirmPickupPin(businessId: string | number, orderId: string | number, pin: string) {
    return this.#http.post<ApiResponse<DeliveryOrder>>(buildApiUrl(`businesses/${businessId}/orders/${orderId}/confirm-pickup-pin`), { pin });
  }
  rateOrder(orderId: string | number, rating: number, comment?: string) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`delivery/orders/${orderId}/rate`), { rating, comment });
  }
  myRatings() {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('delivery/me/ratings'));
  }
  myPerformance() {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('delivery/me/performance'));
  }
  adminPerformance() {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/delivery/performance'));
  }
  orderTracking(orderId: string | number) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl(`delivery/orders/${orderId}/tracking`));
  }
}
