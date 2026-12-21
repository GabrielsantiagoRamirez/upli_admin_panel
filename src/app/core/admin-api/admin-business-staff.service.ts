import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import {
  BusinessStaff,
  BusinessStaffPayload,
  BusinessStaffPermissionsRequest,
  UpdateBusinessStaffStatusRequest,
} from './admin-business-staff.models';
import { BusinessStaffRoleTemplate } from './admin-enabled-modules.models';
@Injectable({
  providedIn: 'root',
})
export class AdminBusinessStaffService {
  #http = inject(HttpClient);

  getStaff(filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<BusinessStaff[]>>(buildApiUrl('admin/staff'), {
      params: this.toParams(filters),
    });
  }

  getBusinessStaff(businessId: number | string) {
    return this.#http.get<ApiResponse<BusinessStaff[]>>(
      buildApiUrl(`admin/businesses/${businessId}/staff`)
    );
  }

  getStaffById(id: number | string) {
    return this.#http.get<ApiResponse<BusinessStaff>>(buildApiUrl(`admin/staff/${id}`));
  }

  createStaff(payload: BusinessStaffPayload) {
    return this.#http.post<ApiResponse<BusinessStaff>>(buildApiUrl('admin/staff'), payload);
  }

  createBusinessStaff(businessId: number | string, payload: BusinessStaffPayload) {
    return this.#http.post<ApiResponse<BusinessStaff>>(
      buildApiUrl(`admin/businesses/${businessId}/staff`),
      payload
    );
  }

  updateStaff(id: number | string, payload: BusinessStaffPayload) {
    return this.#http.put<ApiResponse<BusinessStaff>>(buildApiUrl(`admin/staff/${id}`), payload);
  }

  updateBusinessStaff(
    businessId: number | string,
    userId: number | string,
    payload: BusinessStaffPayload
  ) {
    return this.#http.put<ApiResponse<BusinessStaff>>(
      buildApiUrl(`admin/businesses/${businessId}/staff/${userId}`),
      payload
    );
  }

  updateStatus(id: number | string, payload: UpdateBusinessStaffStatusRequest) {
    return this.#http.put<ApiResponse<BusinessStaff>>(
      buildApiUrl(`admin/staff/${id}/status`),
      payload
    );
  }

  updateBusinessStaffStatus(
    businessId: number | string,
    userId: number | string,
    payload: UpdateBusinessStaffStatusRequest
  ) {
    return this.#http.put<ApiResponse<BusinessStaff>>(
      buildApiUrl(`admin/businesses/${businessId}/staff/${userId}/status`),
      payload
    );
  }

  updatePermissions(id: number | string, payload: BusinessStaffPermissionsRequest) {
    return this.#http.put<ApiResponse<BusinessStaff>>(
      buildApiUrl(`admin/staff/${id}/permissions`),
      payload
    );
  }

  getStaffPermissionCatalog() {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('businesses/staff-permissions-catalog'));
  }

  /** Alias legacy documentado en contrato. */
  getStaffPermissionCatalogLegacy() {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('permissions/staff-catalog'));
  }

  getBusinessStaffRoles(businessId: number | string) {
    return this.#http.get<ApiResponse<BusinessStaffRoleTemplate[]>>(
      buildApiUrl(`businesses/${businessId}/staff-roles`)
    );
  }

  updateBusinessStaffPermissions(
    businessId: number | string,
    userId: number | string,
    payload: BusinessStaffPermissionsRequest | string[]
  ) {
    return this.#http.put<ApiResponse<BusinessStaff>>(
      buildApiUrl(`admin/businesses/${businessId}/staff/${userId}/permissions`),
      payload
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
