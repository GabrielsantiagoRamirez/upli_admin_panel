import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import { QrResolveResult, QrStandardResponse, QrTypeDefinition } from './admin-qr.models';
import { buildQrScanPayload } from './admin-qr.util';
import { ModuleRecord } from './non-financial-modules.service';

@Injectable({ providedIn: 'root' })
export class AdminQrService {
  #http = inject(HttpClient);

  getTypes() {
    return this.#http.get<ApiResponse<QrTypeDefinition[]>>(buildApiUrl('qr/types'));
  }

  resolve(raw: string) {
    return this.#http.post<ApiResponse<QrResolveResult>>(buildApiUrl('qr/resolve'), { raw: raw.trim() });
  }

  generate(payload: ModuleRecord) {
    return this.#http.post<ApiResponse<QrStandardResponse>>(buildApiUrl('qr/generate'), payload);
  }

  validate(raw: string, extras: ModuleRecord = {}) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl('qr/validate'), buildQrScanPayload(raw, extras));
  }

  redeem(raw: string, extras: ModuleRecord = {}) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl('qr/redeem'), buildQrScanPayload(raw, extras));
  }

  getById(id: string | number) {
    return this.#http.get<ApiResponse<QrStandardResponse>>(buildApiUrl(`qr/${id}`));
  }

  getPaymentQr(token: string) {
    return this.#http.get<ApiResponse<ModuleRecord>>(buildApiUrl(`payments/qr/${encodeURIComponent(extractPaymentToken(token))}`));
  }

  createBusinessPaymentQr(businessId: string | number, payload: ModuleRecord = {}) {
    return this.#http.post<ApiResponse<QrStandardResponse>>(buildApiUrl(`businesses/${businessId}/payment-qrs`), payload);
  }
}

function extractPaymentToken(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/ciervo:\/\/pay\/qr\/([^/?#\s]+)/i);
  return match?.[1] ?? trimmed;
}
