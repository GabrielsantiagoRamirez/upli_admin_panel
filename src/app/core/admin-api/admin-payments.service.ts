import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import {
  AdminWalletCard,
  ExchangeRatesResponse,
  NfcChargeRequest,
  NfcChargeResponse,
  NfcValidateRequest,
  NfcValidateResponse,
  PayWithPinRequest,
  PaymentConfig,
  CreateRefundRequest,
  PaymentIntent,
  PaymentListFilters,
  PaymentRefund,
  PaymentSummary,
  PaymentWebhookEvent,
  PinPaymentResponse,
  VerifyPinRequest,
} from './admin-payments.models';

@Injectable({
  providedIn: 'root',
})
export class AdminPaymentsService {
  #http = inject(HttpClient);

  getPaymentConfig() {
    return this.#http.get<ApiResponse<PaymentConfig>>(buildApiUrl('payments/config'));
  }

  getPaymentIntent(paymentIntentId: string | number) {
    return this.#http.get<ApiResponse<PaymentIntent>>(buildApiUrl(`payments/intents/${paymentIntentId}`));
  }

  // —— SuperAdmin ——
  getAdminPayments(filters: PaymentListFilters = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/payments'), { params: this.toParams(filters) });
  }

  getAdminPayment(paymentIntentId: string | number) {
    return this.#http.get<ApiResponse<PaymentIntent>>(buildApiUrl(`admin/payments/${paymentIntentId}`));
  }

  getAdminPaymentsSummary(filters: PaymentListFilters = {}) {
    return this.#http.get<ApiResponse<PaymentSummary>>(buildApiUrl('admin/payments/summary'), {
      params: this.toParams(filters),
    });
  }

  getAdminWebhookEvents(filters: PaymentListFilters = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/payments/webhook-events'), {
      params: this.toParams(filters),
    });
  }

  syncProviderPayment(paymentIntentId: string | number, providerPaymentId: string) {
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`admin/payments/${paymentIntentId}/sync-provider?providerPaymentId=${encodeURIComponent(providerPaymentId)}`),
      {}
    );
  }

  reconcilePayment(paymentIntentId: string | number, providerPaymentId: string) {
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`admin/payments/${paymentIntentId}/reconcile?providerPaymentId=${encodeURIComponent(providerPaymentId)}`),
      {}
    );
  }

  reprocessWebhookEvent(eventId: string | number) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/payments/webhook-events/${eventId}/reprocess`), {});
  }

  getPaymentRefunds(paymentIntentId: string | number) {
    return this.#http.get<ApiResponse<PaymentRefund[]>>(buildApiUrl(`payments/${paymentIntentId}/refunds`));
  }

  createRefund(paymentIntentId: string | number, payload: CreateRefundRequest) {
    return this.#http.post<ApiResponse<PaymentRefund>>(buildApiUrl(`payments/${paymentIntentId}/refund`), payload);
  }

  getExchangeRates() {
    return this.#http.get<ApiResponse<ExchangeRatesResponse>>(buildApiUrl('admin/exchange-rates'));
  }

  refreshExchangeRates() {
    return this.#http.post<ApiResponse<ExchangeRatesResponse>>(buildApiUrl('admin/exchange-rates/refresh'), {});
  }

  getAdminWalletCards(filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<AdminWalletCard[] | { items: AdminWalletCard[] }>>(
      buildApiUrl('admin/wallet/cards'),
      { params: this.toParams(filters) }
    );
  }

  getAdminWalletTransactions(filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/wallet/transactions'), {
      params: this.toParams(filters),
    });
  }

  // —— Business owner/staff ——
  getBusinessPayments(businessId: number | string, filters: PaymentListFilters = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl(`businesses/${businessId}/payments`), {
      params: this.toParams(filters),
    });
  }

  getBusinessPayment(businessId: number | string, paymentIntentId: string | number) {
    return this.#http.get<ApiResponse<PaymentIntent>>(
      buildApiUrl(`businesses/${businessId}/payments/${paymentIntentId}`)
    );
  }

  getBusinessPaymentsSummary(businessId: number | string, filters: PaymentListFilters = {}) {
    return this.#http.get<ApiResponse<PaymentSummary>>(
      buildApiUrl(`businesses/${businessId}/payments/summary`),
      { params: this.toParams(filters) }
    );
  }

  // —— PIN (panel comercio) ——
  verifyPin(pinId: string | number, request: VerifyPinRequest) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`pins/${pinId}/verify`), request);
  }

  capturePinPayment(request: PayWithPinRequest) {
    return this.#http.post<ApiResponse<PinPaymentResponse>>(buildApiUrl('payments/pin'), request);
  }

  validateNfcSession(request: NfcValidateRequest) {
    return this.#http.post<ApiResponse<NfcValidateResponse>>(buildApiUrl('wallet/nfc/validate'), request);
  }

  chargeNfc(request: NfcChargeRequest) {
    return this.#http.post<ApiResponse<NfcChargeResponse>>(buildApiUrl('wallet/nfc/charge'), request);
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
