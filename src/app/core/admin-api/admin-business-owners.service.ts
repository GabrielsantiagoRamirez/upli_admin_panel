import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import {
  BusinessOwner,
  BusinessOwnerAssignmentRequest,
  BusinessOwnerPayload,
  UpdateBusinessOwnerStatusRequest,
} from './admin-business-owners.models';

@Injectable({
  providedIn: 'root',
})
export class AdminBusinessOwnersService {
  #http = inject(HttpClient);

  getOwners(filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<BusinessOwner[]>>(
      buildApiUrl('admin/business-owners'),
      { params: this.toParams(filters) }
    );
  }

  getOwnerById(id: number | string) {
    return this.#http.get<ApiResponse<BusinessOwner>>(
      buildApiUrl(`admin/business-owners/${id}`)
    );
  }

  createOwner(payload: BusinessOwnerPayload) {
    return this.#http.post<ApiResponse<BusinessOwner>>(
      buildApiUrl('admin/business-owners'),
      payload
    );
  }

  updateOwner(id: number | string, payload: BusinessOwnerPayload) {
    return this.#http.put<ApiResponse<BusinessOwner>>(
      buildApiUrl(`admin/business-owners/${id}`),
      payload
    );
  }

  updateStatus(id: number | string, payload: UpdateBusinessOwnerStatusRequest) {
    return this.#http.put<ApiResponse<BusinessOwner>>(
      buildApiUrl(`admin/business-owners/${id}/status`),
      payload
    );
  }

  assignOwner(businessId: number | string, payload: BusinessOwnerAssignmentRequest) {
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`admin/businesses/${businessId}/owner`),
      payload
    );
  }

  changePrimaryOwner(businessId: number | string, userId: number | string) {
    return this.#http.put<ApiResponse<unknown>>(
      buildApiUrl(`admin/businesses/${businessId}/owner/${userId}`),
      {}
    );
  }

  removeOwner(businessId: number | string, userId: number | string) {
    return this.#http.delete<ApiResponse<unknown>>(
      buildApiUrl(`admin/businesses/${businessId}/owner/${userId}`)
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
