import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import {
  LoyaltyAccess,
  LoyaltyAuditEntry,
  LoyaltyCampaign,
  LoyaltyCheckoutQuote,
  LoyaltyCountryCode,
  LoyaltyCustomer,
  LoyaltyDashboard,
} from './loyalty.models';
import { loyaltyCountryHeaders, loyaltyCountryParams } from './loyalty.util';

@Injectable({ providedIn: 'root' })
export class BusinessLoyaltyService {
  #http = inject(HttpClient);

  private root(businessId: string | number) {
    return buildApiUrl(`v1/businesses/${businessId}/loyalty`);
  }

  getAccess(businessId: string | number, country: LoyaltyCountryCode = '') {
    return this.#http.get<ApiResponse<LoyaltyAccess>>(`${this.root(businessId)}/access`, loyaltyCountryHeaders(country));
  }

  getDashboard(businessId: string | number, filters: Record<string, string | undefined>, country: LoyaltyCountryCode = '') {
    return this.#http.get<ApiResponse<LoyaltyDashboard>>(`${this.root(businessId)}/dashboard`, {
      params: this.params(filters),
      ...loyaltyCountryHeaders(country),
    });
  }

  getCashbackSettings(businessId: string | number, country: LoyaltyCountryCode = '') {
    return this.#http.get<ApiResponse<Record<string, unknown>>>(`${this.root(businessId)}/cashback-settings`, loyaltyCountryHeaders(country));
  }

  putCashbackSettings(businessId: string | number, payload: Record<string, unknown>, country: LoyaltyCountryCode = '') {
    return this.#http.put<ApiResponse<Record<string, unknown>>>(
      `${this.root(businessId)}/cashback-settings`,
      payload,
      loyaltyCountryHeaders(country)
    );
  }

  getPointsSettings(businessId: string | number, country: LoyaltyCountryCode = '') {
    return this.#http.get<ApiResponse<Record<string, unknown>>>(`${this.root(businessId)}/points-settings`, loyaltyCountryHeaders(country));
  }

  putPointsSettings(businessId: string | number, payload: Record<string, unknown>, country: LoyaltyCountryCode = '') {
    return this.#http.put<ApiResponse<Record<string, unknown>>>(
      `${this.root(businessId)}/points-settings`,
      payload,
      loyaltyCountryHeaders(country)
    );
  }

  listCampaigns(
    businessId: string | number,
    filters: Record<string, string | number | undefined>,
    country: LoyaltyCountryCode = ''
  ) {
    return this.#http.get<ApiResponse<LoyaltyCampaign[]>>(`${this.root(businessId)}/campaigns`, {
      params: this.params(loyaltyCountryParams(filters, country)),
      ...loyaltyCountryHeaders(country),
    });
  }

  createCampaign(businessId: string | number, payload: Record<string, unknown>, country: LoyaltyCountryCode = '') {
    return this.#http.post<ApiResponse<LoyaltyCampaign>>(`${this.root(businessId)}/campaigns`, payload, loyaltyCountryHeaders(country));
  }

  getCampaign(businessId: string | number, id: number, country: LoyaltyCountryCode = '') {
    return this.#http.get<ApiResponse<LoyaltyCampaign>>(`${this.root(businessId)}/campaigns/${id}`, loyaltyCountryHeaders(country));
  }

  updateCampaign(businessId: string | number, id: number, payload: Record<string, unknown>, country: LoyaltyCountryCode = '') {
    return this.#http.put<ApiResponse<LoyaltyCampaign>>(
      `${this.root(businessId)}/campaigns/${id}`,
      payload,
      loyaltyCountryHeaders(country)
    );
  }

  deleteCampaign(businessId: string | number, id: number, country: LoyaltyCountryCode = '') {
    return this.#http.delete<ApiResponse<unknown>>(`${this.root(businessId)}/campaigns/${id}`, loyaltyCountryHeaders(country));
  }

  duplicateCampaign(businessId: string | number, id: number, country: LoyaltyCountryCode = '') {
    return this.#http.post<ApiResponse<LoyaltyCampaign>>(
      `${this.root(businessId)}/campaigns/${id}/duplicate`,
      {},
      loyaltyCountryHeaders(country)
    );
  }

  setCampaignStatus(
    businessId: string | number,
    id: number,
    body: { status: string; reason?: string },
    country: LoyaltyCountryCode = ''
  ) {
    return this.#http.post<ApiResponse<LoyaltyCampaign>>(
      `${this.root(businessId)}/campaigns/${id}/status`,
      body,
      loyaltyCountryHeaders(country)
    );
  }

  previewCampaign(businessId: string | number, payload: Record<string, unknown>, country: LoyaltyCountryCode = '') {
    return this.#http.post<ApiResponse<{ preview?: unknown; warnings?: string[] }>>(
      `${this.root(businessId)}/campaigns/preview`,
      payload,
      loyaltyCountryHeaders(country)
    );
  }

  listCustomers(
    businessId: string | number,
    filters: Record<string, string | number | undefined>,
    country: LoyaltyCountryCode = ''
  ) {
    return this.#http.get<ApiResponse<LoyaltyCustomer[]>>(`${this.root(businessId)}/customers`, {
      params: this.params(loyaltyCountryParams(filters, country)),
      ...loyaltyCountryHeaders(country),
    });
  }

  getCustomer(businessId: string | number, customerId: number, country: LoyaltyCountryCode = '') {
    return this.#http.get<ApiResponse<LoyaltyCustomer>>(
      `${this.root(businessId)}/customers/${customerId}`,
      loyaltyCountryHeaders(country)
    );
  }

  adjustCustomer(
    businessId: string | number,
    customerId: number,
    body: { bucket: string; delta: number; reason: string },
    country: LoyaltyCountryCode = ''
  ) {
    return this.#http.post<ApiResponse<unknown>>(
      `${this.root(businessId)}/customers/${customerId}/adjust`,
      body,
      loyaltyCountryHeaders(country)
    );
  }

  checkoutQuote(businessId: string | number, body: Record<string, unknown>, country: LoyaltyCountryCode = '') {
    return this.#http.post<ApiResponse<LoyaltyCheckoutQuote>>(
      `${this.root(businessId)}/checkout/quote`,
      body,
      loyaltyCountryHeaders(country)
    );
  }

  checkoutCommit(
    businessId: string | number,
    body: Record<string, unknown>,
    idempotencyKey: string,
    country: LoyaltyCountryCode = ''
  ) {
    const headers = new HttpHeaders({
      'Idempotency-Key': idempotencyKey,
      ...(country ? { 'X-App-Country': country } : {}),
    });
    return this.#http.post<ApiResponse<unknown>>(`${this.root(businessId)}/checkout/commit`, body, { headers });
  }

  checkoutReverse(businessId: string | number, body: { transactionId: number; reason: string }, country: LoyaltyCountryCode = '') {
    return this.#http.post<ApiResponse<unknown>>(`${this.root(businessId)}/checkout/reverse`, body, loyaltyCountryHeaders(country));
  }

  listLedger(businessId: string | number, filters: Record<string, string | number | undefined>, country: LoyaltyCountryCode = '') {
    return this.#http.get<ApiResponse<unknown[]>>(`${this.root(businessId)}/ledger`, {
      params: this.params(loyaltyCountryParams(filters, country)),
      ...loyaltyCountryHeaders(country),
    });
  }

  listAudit(businessId: string | number, filters: Record<string, string | number | undefined>, country: LoyaltyCountryCode = '') {
    return this.#http.get<ApiResponse<LoyaltyAuditEntry[]>>(`${this.root(businessId)}/audit`, {
      params: this.params(loyaltyCountryParams(filters, country)),
      ...loyaltyCountryHeaders(country),
    });
  }

  getReports(businessId: string | number, filters: Record<string, string | undefined>, country: LoyaltyCountryCode = '') {
    return this.#http.get<ApiResponse<Record<string, unknown>>>(`${this.root(businessId)}/reports`, {
      params: this.params(filters),
      ...loyaltyCountryHeaders(country),
    });
  }

  private params(filters: Record<string, string | number | undefined>): HttpParams {
    let p = new HttpParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') p = p.set(k, String(v));
    });
    return p;
  }

  exportCsv(
    businessId: string | number,
    kind: string,
    filters: Record<string, string | undefined>,
    country: LoyaltyCountryCode = ''
  ) {
    return this.#http.get(`${this.root(businessId)}/export`, {
      params: { kind, ...filters, ...(country ? { country } : {}) },
      responseType: 'blob',
      ...loyaltyCountryHeaders(country),
    });
  }

  listStaff(businessId: string | number, country: LoyaltyCountryCode = '') {
    return this.#http.get<ApiResponse<unknown[]>>(`${this.root(businessId)}/staff`, loyaltyCountryHeaders(country));
  }

  updateStaff(
    businessId: string | number,
    userId: number,
    body: { role: string; branchIds: number[]; permissions: string[] },
    country: LoyaltyCountryCode = ''
  ) {
    return this.#http.put<ApiResponse<unknown>>(`${this.root(businessId)}/staff/${userId}`, body, loyaltyCountryHeaders(country));
  }

  getPaymentMethods(businessId: string | number, country: LoyaltyCountryCode = '') {
    return this.#http.get<ApiResponse<unknown[]>>(buildApiUrl(`v1/businesses/${businessId}/payment-methods`), loyaltyCountryHeaders(country));
  }

  getCatalogVersion(businessId?: string | number, country: LoyaltyCountryCode = '') {
    const params: Record<string, string> = {};
    if (businessId) params['businessId'] = String(businessId);
    if (country) params['country'] = country;
    return this.#http.get<ApiResponse<{ version?: number }>>(buildApiUrl('v1/loyalty/catalog-version'), {
      params,
      ...loyaltyCountryHeaders(country),
    });
  }
}
