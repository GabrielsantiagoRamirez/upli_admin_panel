import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import { AssignDeliveryResponse, BusinessDeliverySettlement, BusinessSettlementAccount, BusinessSettlementAccountRequest, CreateDeliveryOrderRequest, DeliveryAvailability, DeliveryOrder, DeliveryProfile, DeliveryReturn, DeliverySettlementAccountReview, HandoverRequest, PaginatedDeliveryOrders, SettlementAccountStatus } from './admin-delivery.models';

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
  getCouriers(businessId: string | number) {
    return this.#http.get<ApiResponse<DeliveryRecord[]>>(buildApiUrl(`businesses/${businessId}/delivery/couriers`));
  }
  getMetrics(businessId: string | number) {
    return this.#http.get<ApiResponse<DeliveryRecord>>(buildApiUrl(`businesses/${businessId}/delivery/metrics`));
  }
  getAvailability(businessId: string | number) {
    return this.#http.get<ApiResponse<DeliveryAvailability>>(buildApiUrl(`businesses/${businessId}/delivery/availability`));
  }
  createOrder(businessId: string | number, request: CreateDeliveryOrderRequest) {
    return this.#http.post<ApiResponse<DeliveryOrder>>(buildApiUrl(`businesses/${businessId}/delivery-orders`), request);
  }
  getOrders(businessId: string | number, page = 1, pageSize = 50, filters: { status?: string; date?: string; search?: string } = {}) {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') params = params.set(key, value);
    });
    return this.#http.get<ApiResponse<PaginatedDeliveryOrders | DeliveryOrder[]>>(buildApiUrl(`businesses/${businessId}/delivery-orders`), { params });
  }
  getOrder(businessId: string | number, orderId: string | number) {
    return this.#http.get<ApiResponse<DeliveryOrder>>(buildApiUrl(`businesses/${businessId}/delivery-orders/${orderId}`));
  }
  updateOrderStatus(businessId: string | number, orderId: string | number, status: string, notes?: string) {
    return this.#http.put<ApiResponse<DeliveryOrder>>(buildApiUrl(`businesses/${businessId}/delivery-orders/${orderId}/status`), { status, notes: notes || null });
  }
  assignDelivery(businessId: string | number, orderId: string | number, deliveryProfileId: number) {
    return this.#http.post<ApiResponse<AssignDeliveryResponse>>(buildApiUrl(`businesses/${businessId}/delivery-orders/${orderId}/assign-delivery`), { deliveryProfileId });
  }
  autoAssign(businessId: string | number, orderId: string | number) {
    return this.#http.post<ApiResponse<AssignDeliveryResponse>>(buildApiUrl(`businesses/${businessId}/delivery-orders/${orderId}/auto-assign`), {});
  }
  getOrderReturns(orderId: string | number) {
    return this.#http.get<ApiResponse<DeliveryReturn[]>>(buildApiUrl(`delivery/orders/${orderId}/returns`));
  }
  saveBusinessSettlementAccount(businessId: string | number, request: BusinessSettlementAccountRequest) {
    return this.#http.put<ApiResponse<BusinessSettlementAccount>>(buildApiUrl(`businesses/${businessId}/settlement-account`), request);
  }
  getBusinessSettlements(businessId: string | number) {
    return this.#http.get<ApiResponse<BusinessDeliverySettlement[]>>(buildApiUrl(`businesses/${businessId}/delivery-settlements`));
  }
  confirmPickupPin(businessId: string | number, orderId: string | number, pin: string) {
    return this.#http.post<ApiResponse<DeliveryOrder>>(buildApiUrl(`businesses/${businessId}/delivery-orders/${orderId}/confirm-pickup-pin`), { pin });
  }
  handover(businessId: string | number, orderId: string | number, request: HandoverRequest) {
    return this.#http.post<ApiResponse<DeliveryOrder>>(buildApiUrl(`businesses/${businessId}/delivery-orders/${orderId}/handover`), request);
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
  getDeliverySettlementAccounts(status: SettlementAccountStatus = 'Pending') {
    const params = new HttpParams().set('status', status);
    return this.#http.get<ApiResponse<DeliverySettlementAccountReview[]>>(buildApiUrl('admin/delivery/settlement-accounts'), { params });
  }
  approveDeliverySettlementAccount(accountId: string | number) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/delivery/settlement-accounts/${accountId}/approve`), {});
  }
  rejectDeliverySettlementAccount(accountId: string | number, reason: string) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/delivery/settlement-accounts/${accountId}/reject`), { reason });
  }
  orderTracking(orderId: string | number) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl(`delivery/orders/${orderId}/tracking`));
  }
}
