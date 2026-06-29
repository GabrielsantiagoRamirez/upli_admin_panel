import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import {
  MembershipCanUse,
  MembershipOverrideRequest,
  MembershipPlan,
  MembershipTrialRequest,
  OwnerMembership,
  SubscribeIntentRequest,
  SubscribeIntentResponse,
} from './admin-memberships.models';

@Injectable({
  providedIn: 'root',
})
export class AdminMembershipsService {
  #http = inject(HttpClient);

  getMyMembership() {
    return this.#http.get<ApiResponse<OwnerMembership>>(buildApiUrl('business-memberships/me'));
  }

  getMyLimits() {
    return this.#http.get<ApiResponse<Record<string, unknown>>>(buildApiUrl('business-memberships/me/limits'));
  }

  getMyUsage() {
    return this.#http.get<ApiResponse<Record<string, unknown>>>(buildApiUrl('business-memberships/me/usage'));
  }

  getMyFeatures() {
    return this.#http.get<ApiResponse<Record<string, unknown> | string[]>>(buildApiUrl('business-memberships/me/features'));
  }

  canUse(feature: string) {
    return this.#http.get<ApiResponse<MembershipCanUse>>(buildApiUrl(`business-memberships/me/can-use?feature=${encodeURIComponent(feature)}`));
  }

  canCreate(resource: string) {
    return this.#http.get<ApiResponse<MembershipCanUse>>(buildApiUrl(`business-memberships/me/can-create?resource=${encodeURIComponent(resource)}`));
  }

  /** Planes públicos — contrato PAYMENTS-API-CONTRACT §3 */
  getPublicPlans(audience: 'business' | 'enterprise' | 'client' = 'business', countryCode?: string) {
    let params = new HttpParams().set('audience', audience);
    if (countryCode) params = params.set('countryCode', countryCode);
    return this.#http.get<ApiResponse<MembershipPlan[]>>(buildApiUrl('memberships/plans'), { params });
  }

  /** Checkout membresía business — solo membershipPlanId + idempotencyKey */
  createSubscribeIntent(payload: SubscribeIntentRequest) {
    return this.#http.post<ApiResponse<SubscribeIntentResponse>>(
      buildApiUrl('business-memberships/subscribe-intents'),
      payload
    );
  }

  cancel() {
    return this.#http.post<ApiResponse<OwnerMembership>>(buildApiUrl('business-memberships/cancel'), {});
  }

  getInvoices() {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('business-memberships/invoices'));
  }

  getPayments() {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('business-memberships/payments'));
  }

  // —— SuperAdmin gestión planes ——
  getAdminMembershipPlans() {
    return this.#http.get<ApiResponse<MembershipPlan[]>>(buildApiUrl('admin/membership-plans'));
  }

  getAllPublicPlans() {
    return this.#http.get<ApiResponse<MembershipPlan[]>>(buildApiUrl('memberships/plans'));
  }

  createPlan(payload: MembershipPlan) {
    return this.#http.post<ApiResponse<MembershipPlan>>(buildApiUrl('admin/membership-plans'), payload);
  }

  updatePlan(planId: string | number, payload: MembershipPlan) {
    return this.#http.put<ApiResponse<MembershipPlan>>(buildApiUrl(`admin/membership-plans/${planId}`), payload);
  }

  updatePlanLimits(planId: string | number, limits: Record<string, unknown>) {
    return this.#http.put<ApiResponse<MembershipPlan>>(buildApiUrl(`admin/membership-plans/${planId}/limits`), limits);
  }

  updatePlanFeatures(planId: string | number, features: Record<string, unknown> | string[]) {
    return this.#http.put<ApiResponse<MembershipPlan>>(buildApiUrl(`admin/membership-plans/${planId}/features`), features);
  }

  getBusinessMemberships() {
    return this.#http.get<ApiResponse<OwnerMembership[]>>(buildApiUrl('admin/business-memberships'));
  }

  getBusinessMembership(ownerId: string | number) {
    return this.#http.get<ApiResponse<OwnerMembership>>(buildApiUrl(`admin/business-memberships/${ownerId}`));
  }

  overrideMembership(ownerId: string | number, payload: MembershipOverrideRequest) {
    return this.#http.put<ApiResponse<OwnerMembership>>(buildApiUrl(`admin/business-memberships/${ownerId}/override`), payload);
  }

  grantTrial(ownerId: string | number, payload: MembershipTrialRequest) {
    return this.#http.post<ApiResponse<OwnerMembership>>(buildApiUrl(`admin/business-memberships/${ownerId}/grant-trial`), payload);
  }
}
