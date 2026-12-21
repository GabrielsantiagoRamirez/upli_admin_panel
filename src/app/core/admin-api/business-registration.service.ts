import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import {
  BusinessOwnerRequestPayload,
  BusinessRegistrationDocumentPayload,
  BusinessRegistrationPayload,
  BusinessRegistrationStatusResponse,
} from './business-registration.models';

@Injectable({ providedIn: 'root' })
export class BusinessRegistrationService {
  #http = inject(HttpClient);

  createOwnerRequest(payload: BusinessOwnerRequestPayload) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl('business-owner-requests'), payload);
  }

  createRegistration(payload: BusinessRegistrationPayload) {
    return this.#http.post<ApiResponse<BusinessRegistrationStatusResponse>>(buildApiUrl('business-registration'), payload);
  }

  getMine() {
    return this.#http.get<ApiResponse<BusinessRegistrationStatusResponse>>(buildApiUrl('business-registration/me'));
  }

  update(id: number | string, payload: BusinessRegistrationPayload) {
    return this.#http.put<ApiResponse<BusinessRegistrationStatusResponse>>(buildApiUrl(`business-registration/${id}`), payload);
  }

  addDocument(id: number | string, payload: BusinessRegistrationDocumentPayload) {
    return this.#http.post<ApiResponse<BusinessRegistrationStatusResponse>>(buildApiUrl(`business-registration/${id}/documents`), payload);
  }

  uploadDocumentFile(id: number | string, file: File, documentType: string) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('documentType', documentType);
    formData.append('fileName', file.name);
    return this.#http.post<ApiResponse<BusinessRegistrationStatusResponse>>(
      buildApiUrl(`business-registration/${id}/documents/upload`),
      formData
    );
  }

  getRequirements(id: number | string) {
    return this.#http.get<ApiResponse<BusinessRegistrationStatusResponse>>(buildApiUrl(`business-registration/${id}/requirements`));
  }

  submit(id: number | string, force = false) {
    return this.#http.post<ApiResponse<BusinessRegistrationStatusResponse>>(buildApiUrl(`business-registration/${id}/submit`), { force });
  }

  getAdminRegistrations() {
    return this.#http.get<ApiResponse<BusinessRegistrationStatusResponse[]>>(buildApiUrl('admin/business-registrations'));
  }

  getAdminRegistration(id: number | string) {
    return this.#http.get<ApiResponse<BusinessRegistrationStatusResponse>>(buildApiUrl(`admin/business-registrations/${id}`));
  }

  approve(id: number | string, reviewNotes?: string) {
    return this.#http.post<ApiResponse<BusinessRegistrationStatusResponse>>(buildApiUrl(`admin/business-registrations/${id}/approve`), { reviewNotes });
  }

  reject(id: number | string, reviewNotes: string) {
    return this.#http.post<ApiResponse<BusinessRegistrationStatusResponse>>(buildApiUrl(`admin/business-registrations/${id}/reject`), { reviewNotes, motivo: reviewNotes });
  }

  requestChanges(id: number | string, reviewNotes: string) {
    return this.#http.post<ApiResponse<BusinessRegistrationStatusResponse>>(buildApiUrl(`admin/business-registrations/${id}/request-changes`), { reviewNotes, motivo: reviewNotes });
  }

  suspend(id: number | string, reviewNotes: string) {
    return this.#http.post<ApiResponse<BusinessRegistrationStatusResponse>>(buildApiUrl(`admin/business-registrations/${id}/suspend`), { reviewNotes, motivo: reviewNotes });
  }
}
