import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ApiResponse } from './api-response.models';
import {
  AdminBusiness,
  CreateBusinessRequest,
  UpdateBusinessRequest,
  UpdateBusinessStatusRequest,
} from './admin-business.models';
import { BusinessEnabledModules } from './admin-enabled-modules.models';
import { buildApiUrl } from './api-url.util';
import { BusinessCategory } from '../../interfaces/business-category';

@Injectable({
  providedIn: 'root',
})
export class AdminBusinessesService {
  #http = inject(HttpClient);

  getBusinesses() {
    return this.#http.get<ApiResponse<AdminBusiness[]>>(buildApiUrl('businesses'));
  }

  searchBusinesses(filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/businesses/search'), {
      params: this.toParams(filters),
    });
  }

  getBusinessCategories() {
    return this.#http.get<ApiResponse<BusinessCategory[]> | BusinessCategory[]>(
      buildApiUrl('business-categories')
    );
  }

  getPendingApprovals() {
    return this.#http.get<ApiResponse<AdminBusiness[]>>(buildApiUrl('admin/approvals/pending'));
  }

  getBusinessById(id: number | string) {
    return this.#http.get<ApiResponse<AdminBusiness>>(buildApiUrl(`businesses/${id}`));
  }

  getEnabledModules(businessId: number | string) {
    return this.#http.get<ApiResponse<BusinessEnabledModules>>(
      buildApiUrl(`businesses/${businessId}/enabled-modules`)
    );
  }

  getCategorySubcategories(categoryId: number | string) {
    return this.#http.get<ApiResponse<unknown[]>>(
      buildApiUrl(`business-categories/${categoryId}/subcategories`)
    );
  }

  uploadBanner(id: number | string, file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`businesses/${id}/banner`), formData);
  }

  uploadPhotos(id: number | string, file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`businesses/${id}/photos`), formData);
  }

  uploadPromoVideo(id: number | string, file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${id}/promo-video`),
      formData
    );
  }

  deleteBusinessMedia(businessId: number | string, mediaId: number | string) {
    return this.#http.delete<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${businessId}/media/${mediaId}`)
    );
  }

  createBusiness(payload: CreateBusinessRequest) {
    return this.#http.post<ApiResponse<AdminBusiness>>(
      buildApiUrl('businesses'),
      payload
    );
  }

  updateBusiness(id: number | string, payload: UpdateBusinessRequest) {
    return this.#http.put<ApiResponse<AdminBusiness>>(
      buildApiUrl(`businesses/${id}`),
      payload
    );
  }

  highlightBusiness(id: number | string, highlighted: boolean) {
    return this.#http.put<ApiResponse<AdminBusiness>>(
      buildApiUrl(`businesses/${id}/highlight?highlighted=${highlighted}`),
      {}
    );
  }

  uploadPhoto(id: number | string, file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${id}/photos`),
      formData
    );
  }

  uploadDocument(id: number | string, file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`businesses/${id}/documents`),
      formData
    );
  }

  updateStatus(id: number | string, payload: UpdateBusinessStatusRequest) {
    return this.#http.put<ApiResponse<AdminBusiness>>(
      buildApiUrl(`businesses/${id}/status?statusId=${payload.statusId}`),
      {}
    );
  }

  approveBusiness(id: number | string) {
    return this.#http.post<ApiResponse<AdminBusiness>>(
      buildApiUrl(`admin/approvals/businesses/${id}/approve`),
      {}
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
