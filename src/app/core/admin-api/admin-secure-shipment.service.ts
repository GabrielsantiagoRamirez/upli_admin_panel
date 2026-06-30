import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import {
  SecureShipmentAuditEvent,
  SecureShipmentDispute,
  SecureShipmentDisputeResolveRequest,
  SecureShipmentEvidence,
  SecureShipmentExecutePaymentRequest,
  SecureShipmentHold,
  SecureShipmentListFilters,
  SecureShipmentPayment,
  SecureShipmentReceipt,
  SecureShipmentSummary,
} from './admin-secure-shipment.models';

@Injectable({ providedIn: 'root' })
export class AdminSecureShipmentService {
  #http = inject(HttpClient);

  list(filters: SecureShipmentListFilters = {}) {
    return this.#http.get<ApiResponse<SecureShipmentSummary[]>>(buildApiUrl('admin/secure-shipments'), {
      params: this.toParams(filters),
    });
  }

  get(publicId: string) {
    return this.#http.get<ApiResponse<SecureShipmentSummary>>(buildApiUrl(`admin/secure-shipments/${publicId}`));
  }

  disputes(take = 100) {
    return this.#http.get<ApiResponse<SecureShipmentDispute[]>>(buildApiUrl('admin/secure-shipments/disputes'), {
      params: new HttpParams().set('take', String(take)),
    });
  }

  audit(take = 100) {
    return this.#http.get<ApiResponse<SecureShipmentAuditEvent[]>>(buildApiUrl('admin/secure-shipments/audit'), {
      params: new HttpParams().set('take', String(take)),
    });
  }

  getHold(publicId: string) {
    return this.#http.get<ApiResponse<SecureShipmentHold>>(buildApiUrl(`secure-shipments/${publicId}/hold`));
  }

  getPayment(publicId: string) {
    return this.#http.get<ApiResponse<SecureShipmentPayment>>(buildApiUrl(`secure-shipments/${publicId}/payment`));
  }

  getReceipt(publicId: string) {
    return this.#http.get<ApiResponse<SecureShipmentReceipt>>(buildApiUrl(`secure-shipments/${publicId}/receipt`));
  }

  listEvidence(publicId: string) {
    return this.#http.get<ApiResponse<SecureShipmentEvidence[]>>(buildApiUrl(`secure-shipments/${publicId}/evidence`));
  }

  listDisputes(publicId: string) {
    return this.#http.get<ApiResponse<SecureShipmentDispute[]>>(buildApiUrl(`secure-shipments/${publicId}/disputes`));
  }

  resolveDispute(publicId: string, disputeId: number, body: SecureShipmentDisputeResolveRequest) {
    return this.#http.post<ApiResponse<SecureShipmentDispute>>(
      buildApiUrl(`secure-shipments/${publicId}/disputes/${disputeId}/resolve`),
      body
    );
  }

  refundDispute(publicId: string, disputeId: number, body: SecureShipmentDisputeResolveRequest) {
    return this.#http.post<ApiResponse<SecureShipmentDispute>>(
      buildApiUrl(`secure-shipments/${publicId}/disputes/${disputeId}/refund`),
      body
    );
  }

  releaseDispute(publicId: string, disputeId: number, body: SecureShipmentExecutePaymentRequest) {
    return this.#http.post<ApiResponse<SecureShipmentDispute>>(
      buildApiUrl(`secure-shipments/${publicId}/disputes/${disputeId}/release`),
      body
    );
  }

  private toParams(filters: SecureShipmentListFilters): HttpParams {
    let params = new HttpParams();
    if (filters.take != null) params = params.set('take', String(filters.take));
    if (filters.status != null && filters.status !== '') params = params.set('status', String(filters.status));
    if (filters.businessId != null && filters.businessId !== '') params = params.set('businessId', String(filters.businessId));
    return params;
  }
}
