import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import {
  AdminPaymentApprovalRow,
  AdminPaymentRequestRow,
  ChatButtonDefinition,
  DeliveryCountryConfig,
  FinancialAuditFilters,
  FinancialHistoryFilters,
  FinancialHistoryItem,
  PaymentReceiptRow,
} from './admin-financial.models';

@Injectable({ providedIn: 'root' })
export class AdminFinancialService {
  #http = inject(HttpClient);

  getFinancialAuditLogs(filters: FinancialAuditFilters = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/financial-audit/logs'), {
      params: this.toParams(filters),
    });
  }

  getAdminReceipts(filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/receipts'), { params: this.toParams(filters) });
  }

  getAdminReceipt(id: string | number) {
    return this.#http.get<ApiResponse<PaymentReceiptRow>>(buildApiUrl(`admin/receipts/${id}`));
  }

  downloadAdminReceiptPdf(id: string | number) {
    return this.#http.get(buildApiUrl(`admin/receipts/${id}/pdf`), { responseType: 'blob' });
  }

  getAdminFinancialHistory(filters: FinancialHistoryFilters) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/financial-history'), {
      params: this.toParams(filters),
    });
  }

  getGlobalFinancialHistory(filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/financial-history/global'), {
      params: this.toParams(filters),
    });
  }

  getAdminPaymentRequests(filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/payment-requests'), {
      params: this.toParams(filters),
    });
  }

  getAdminPaymentRequest(id: string | number) {
    return this.#http.get<ApiResponse<AdminPaymentRequestRow>>(buildApiUrl(`admin/payment-requests/${id}`));
  }

  getAdminPaymentApprovals(filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/payment-approvals'), {
      params: this.toParams(filters),
    });
  }

  getAdminPaymentApproval(id: string | number) {
    return this.#http.get<ApiResponse<AdminPaymentApprovalRow>>(buildApiUrl(`admin/payment-approvals/${id}`));
  }

  getDeliveryCountryConfigs() {
    return this.#http.get<ApiResponse<DeliveryCountryConfig[]>>(buildApiUrl('admin/delivery/country-config'));
  }

  getDeliveryCountryConfig(countryCode: string) {
    return this.#http.get<ApiResponse<DeliveryCountryConfig>>(
      buildApiUrl(`admin/delivery/country-config/${countryCode}`)
    );
  }

  updateDeliveryCountryConfig(countryCode: string, payload: DeliveryCountryConfig) {
    return this.#http.put<ApiResponse<DeliveryCountryConfig>>(
      buildApiUrl(`admin/delivery/country-config/${countryCode}`),
      payload
    );
  }

  getChatButtons() {
    return this.#http.get<ApiResponse<ChatButtonDefinition[]>>(buildApiUrl('admin/chat/buttons'));
  }

  getChatButton(buttonKey: string) {
    return this.#http.get<ApiResponse<ChatButtonDefinition>>(buildApiUrl(`admin/chat/buttons/${buttonKey}`));
  }

  createChatButton(payload: ChatButtonDefinition) {
    return this.#http.post<ApiResponse<ChatButtonDefinition>>(buildApiUrl('admin/chat/buttons'), payload);
  }

  updateChatButton(buttonKey: string, payload: ChatButtonDefinition) {
    return this.#http.put<ApiResponse<ChatButtonDefinition>>(buildApiUrl(`admin/chat/buttons/${buttonKey}`), payload);
  }

  deleteChatButton(buttonKey: string) {
    return this.#http.delete<ApiResponse<unknown>>(buildApiUrl(`admin/chat/buttons/${buttonKey}`));
  }

  getPaymentTransactions(filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/payments/transactions'), {
      params: this.toParams(filters),
    });
  }

  getAdminWalletMovements(filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/wallet-movements'), {
      params: this.toParams(filters),
    });
  }

  getWalletTransactions(filters: Record<string, string | number | undefined> = {}) {
    return this.getAdminWalletMovements(filters);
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
