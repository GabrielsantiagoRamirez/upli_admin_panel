import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import { LoyaltyAuditEntry, LoyaltyCampaign, LoyaltyCountryCode, LoyaltyMission } from './loyalty.models';
import { loyaltyCountryHeaders, loyaltyCountryParams } from './loyalty.util';

@Injectable({ providedIn: 'root' })
export class AdminLoyaltyService {
  #http = inject(HttpClient);

  private base = buildApiUrl('v1/admin/loyalty');

  listCampaigns(filters: Record<string, string | number | undefined>, country: LoyaltyCountryCode = '') {
    return this.#http.get<ApiResponse<LoyaltyCampaign[]>>(`${this.base}/campaigns`, {
      params: this.params(loyaltyCountryParams(filters, country)),
      ...loyaltyCountryHeaders(country),
    });
  }

  createCampaign(payload: Record<string, unknown>, country: LoyaltyCountryCode = '') {
    return this.#http.post<ApiResponse<LoyaltyCampaign>>(`${this.base}/campaigns`, payload, loyaltyCountryHeaders(country));
  }

  getCampaign(id: number, country: LoyaltyCountryCode = '') {
    return this.#http.get<ApiResponse<LoyaltyCampaign>>(`${this.base}/campaigns/${id}`, loyaltyCountryHeaders(country));
  }

  updateCampaign(id: number, payload: Record<string, unknown>, country: LoyaltyCountryCode = '') {
    return this.#http.put<ApiResponse<LoyaltyCampaign>>(`${this.base}/campaigns/${id}`, payload, loyaltyCountryHeaders(country));
  }

  deleteCampaign(id: number, country: LoyaltyCountryCode = '') {
    return this.#http.delete<ApiResponse<unknown>>(`${this.base}/campaigns/${id}`, loyaltyCountryHeaders(country));
  }

  duplicateCampaign(id: number, country: LoyaltyCountryCode = '') {
    return this.#http.post<ApiResponse<LoyaltyCampaign>>(`${this.base}/campaigns/${id}/duplicate`, {}, loyaltyCountryHeaders(country));
  }

  setCampaignStatus(id: number, body: { status: string; reason?: string }, country: LoyaltyCountryCode = '') {
    return this.#http.post<ApiResponse<LoyaltyCampaign>>(`${this.base}/campaigns/${id}/status`, body, loyaltyCountryHeaders(country));
  }

  previewCampaign(payload: Record<string, unknown>, country: LoyaltyCountryCode = '') {
    return this.#http.post<ApiResponse<{ preview?: unknown; warnings?: string[] }>>(
      `${this.base}/campaigns/preview`,
      payload,
      loyaltyCountryHeaders(country)
    );
  }

  listMissions(country: LoyaltyCountryCode = '') {
    return this.#http.get<ApiResponse<LoyaltyMission[]>>(`${this.base}/missions`, {
      params: country ? { country } : {},
      ...loyaltyCountryHeaders(country),
    });
  }

  createMission(payload: Record<string, unknown>, country: LoyaltyCountryCode = '') {
    return this.#http.post<ApiResponse<LoyaltyMission>>(`${this.base}/missions`, payload, loyaltyCountryHeaders(country));
  }

  updateMission(id: number, payload: Record<string, unknown>, country: LoyaltyCountryCode = '') {
    return this.#http.put<ApiResponse<LoyaltyMission>>(`${this.base}/missions/${id}`, payload, loyaltyCountryHeaders(country));
  }

  deleteMission(id: number, country: LoyaltyCountryCode = '') {
    return this.#http.delete<ApiResponse<unknown>>(`${this.base}/missions/${id}`, loyaltyCountryHeaders(country));
  }

  listAudit(filters: Record<string, string | number | undefined>, country: LoyaltyCountryCode = '') {
    return this.#http.get<ApiResponse<LoyaltyAuditEntry[]>>(`${this.base}/audit`, {
      params: this.params(loyaltyCountryParams(filters, country)),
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

  adjustCustomer(userId: number, body: { bucket: string; delta: number; reason: string }, country: LoyaltyCountryCode = '') {
    return this.#http.post<ApiResponse<unknown>>(`${this.base}/customers/${userId}/adjust`, body, loyaltyCountryHeaders(country));
  }

  listBusinessStaff(businessId: number, country: LoyaltyCountryCode = '') {
    return this.#http.get<ApiResponse<unknown[]>>(`${this.base}/businesses/${businessId}/staff`, loyaltyCountryHeaders(country));
  }

  updateBusinessStaff(
    businessId: number,
    userId: number,
    body: { role: string; branchIds: number[]; permissions: string[] },
    country: LoyaltyCountryCode = ''
  ) {
    return this.#http.put<ApiResponse<unknown>>(
      `${this.base}/businesses/${businessId}/staff/${userId}`,
      body,
      loyaltyCountryHeaders(country)
    );
  }
}
