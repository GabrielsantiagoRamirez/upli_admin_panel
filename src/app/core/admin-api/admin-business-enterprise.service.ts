import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';

export type EnterpriseRecord = Record<string, unknown>;

@Injectable({ providedIn: 'root' })
export class AdminBusinessEnterpriseService {
  #http = inject(HttpClient);

  // —— Branches P1 ——
  listBranches(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'branches'));
  }
  createBranch(businessId: string | number, payload: EnterpriseRecord) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'branches'), payload);
  }
  updateBranch(businessId: string | number, branchId: string | number, payload: EnterpriseRecord) {
    return this.#http.put<ApiResponse<EnterpriseRecord>>(this.b(businessId, `branches/${branchId}`), payload);
  }
  deleteBranch(businessId: string | number, branchId: string | number) {
    return this.#http.delete<ApiResponse<unknown>>(this.b(businessId, `branches/${branchId}`));
  }
  branchDashboard(businessId: string | number, branchId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord>>(this.b(businessId, `branches/${branchId}/dashboard`));
  }
  branchReports(businessId: string | number, branchId: string | number, filters: Record<string, string> = {}) {
    return this.#http.get<ApiResponse<EnterpriseRecord>>(this.b(businessId, `branches/${branchId}/reports`), {
      params: this.params(filters),
    });
  }
  getBranchInventory(businessId: string | number, branchId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord>>(this.b(businessId, `branches/${branchId}/inventory`));
  }
  putBranchInventory(businessId: string | number, branchId: string | number, payload: EnterpriseRecord) {
    return this.#http.put<ApiResponse<EnterpriseRecord>>(this.b(businessId, `branches/${branchId}/inventory`), payload);
  }
  listCashRegisters(businessId: string | number, branchId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, `branches/${branchId}/cash-registers`));
  }
  createCashRegister(businessId: string | number, branchId: string | number, payload: EnterpriseRecord) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, `branches/${branchId}/cash-registers`), payload);
  }
  regenerateBranchQr(businessId: string | number, branchId: string | number) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, `branches/${branchId}/qr/regenerate`), {});
  }
  createBranchPin(businessId: string | number, branchId: string | number, payload: EnterpriseRecord = {}) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, `branches/${branchId}/pins`), payload);
  }

  // —— Orders unified P1 ——
  listOrdersUnified(businessId: string | number, filters: Record<string, string | number> = {}) {
    return this.#http.get<ApiResponse<unknown>>(this.b(businessId, 'orders-unified'), { params: this.params(filters) });
  }
  getOrderUnified(businessId: string | number, orderKey: string) {
    return this.#http.get<ApiResponse<EnterpriseRecord>>(this.b(businessId, `orders-unified/${encodeURIComponent(orderKey)}`));
  }
  updateOrderUnifiedStatus(businessId: string | number, orderKey: string, status: string, note?: string) {
    return this.#http.put<ApiResponse<EnterpriseRecord>>(
      this.b(businessId, `orders-unified/${encodeURIComponent(orderKey)}/status`),
      { status, note: note || null },
    );
  }

  // —— Delivery ops P1 ——
  deliveryCouriers(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'delivery/couriers'));
  }
  deliveryMetrics(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'delivery/metrics'));
  }

  // —— Bookings advanced P1 ——
  bookingsCalendar(businessId: string | number, from: string, to: string) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'bookings/calendar'), {
      params: this.params({ from, to }),
    });
  }
  listTables(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'tables'));
  }
  createTable(businessId: string | number, payload: EnterpriseRecord) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'tables'), payload);
  }
  getCapacity(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'capacity'));
  }
  putCapacity(businessId: string | number, payload: EnterpriseRecord) {
    return this.#http.put<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'capacity'), payload);
  }
  remindBooking(businessId: string | number, bookingId: string | number) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, `bookings/${bookingId}/remind`), {});
  }
  checkInBooking(businessId: string | number, bookingId: string | number) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, `bookings/${bookingId}/check-in`), {});
  }
  checkOutBooking(businessId: string | number, bookingId: string | number) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, `bookings/${bookingId}/check-out`), {});
  }
  listWaitlist(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'waitlist'));
  }
  createWaitlist(businessId: string | number, payload: EnterpriseRecord) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'waitlist'), payload);
  }

  // —— Wallet P2 ——
  wallet(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'wallet'));
  }
  walletMovements(businessId: string | number, filters: Record<string, string> = {}) {
    return this.#http.get<ApiResponse<unknown>>(this.b(businessId, 'wallet/movements'), { params: this.params(filters) });
  }
  walletHolds(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'wallet/holds'));
  }
  walletTransfers(businessId: string | number, payload: EnterpriseRecord) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'wallet/transfers'), payload);
  }
  walletSettlements(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'wallet/settlements'));
  }
  walletRefunds(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'wallet/refunds'));
  }
  paymentMethods(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'payment-methods'));
  }

  // —— Loyalty P2 ——
  loyaltySettings(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'loyalty/settings'));
  }
  putLoyaltySettings(businessId: string | number, payload: EnterpriseRecord) {
    return this.#http.put<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'loyalty/settings'), payload);
  }
  loyaltyCampaigns(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'loyalty/campaigns'));
  }
  createLoyaltyCampaign(businessId: string | number, payload: EnterpriseRecord) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'loyalty/campaigns'), payload);
  }
  loyaltyCoupons(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'loyalty/coupons'));
  }
  createLoyaltyCoupon(businessId: string | number, payload: EnterpriseRecord) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'loyalty/coupons'), payload);
  }
  loyaltyMissions(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'loyalty/missions'));
  }
  createLoyaltyMission(businessId: string | number, payload: EnterpriseRecord) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'loyalty/missions'), payload);
  }
  loyaltyReferral(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'loyalty/referral-program'));
  }
  createLoyaltyReferral(businessId: string | number, payload: EnterpriseRecord) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'loyalty/referral-program'), payload);
  }
  loyaltyHistory(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'loyalty/history'));
  }

  // —— CRM P2 ——
  customers(businessId: string | number, filters: Record<string, string | number> = {}) {
    return this.#http.get<ApiResponse<unknown>>(this.b(businessId, 'customers'), { params: this.params(filters) });
  }
  customer(businessId: string | number, customerId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord>>(this.b(businessId, `customers/${customerId}`));
  }
  customerTimeline(businessId: string | number, customerId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, `customers/${customerId}/timeline`));
  }

  // —— Chat advanced P2 ——
  chatQuickReplies(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'chat/quick-replies'));
  }
  createChatQuickReply(businessId: string | number, payload: EnterpriseRecord) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'chat/quick-replies'), payload);
  }
  chatTags(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'chat/tags'));
  }
  createChatTag(businessId: string | number, payload: EnterpriseRecord) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'chat/tags'), payload);
  }
  chatAutomations(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'chat/automations'));
  }
  createChatAutomation(businessId: string | number, payload: EnterpriseRecord) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'chat/automations'), payload);
  }

  // —— Ads ROI / Marketplace / Reports ——
  adsCampaignResults(businessId: string | number, campaignId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord>>(this.b(businessId, `ads/campaigns/${campaignId}/results`));
  }
  marketplaceListings(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'marketplace/listings'));
  }
  createMarketplaceListing(businessId: string | number, payload: EnterpriseRecord) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'marketplace/listings'), payload);
  }
  reportJson(businessId: string | number, type: string, filters: Record<string, string> = {}) {
    return this.#http.get<ApiResponse<EnterpriseRecord>>(this.b(businessId, `reports/${type}`), {
      params: this.params({ ...filters, format: 'json' }),
    });
  }

  reportCsv(businessId: string | number, type: string, filters: Record<string, string> = {}) {
    return this.#http.get(this.b(businessId, `reports/${type}`), {
      params: this.params({ ...filters, format: 'csv' }),
      responseType: 'text',
    });
  }

  // —— Settings / Security / Support / Insights ——
  settings(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'settings'));
  }
  putSettings(businessId: string | number, settings: EnterpriseRecord) {
    return this.#http.put<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'settings'), { settings });
  }
  enable2fa(businessId: string | number) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(buildApiUrl('businesses/security/2fa/enable'), { businessId });
  }
  verify2fa(businessId: string | number, code: string) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(buildApiUrl('businesses/security/2fa/verify'), { businessId, code });
  }
  auditLogs(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'audit-logs'));
  }
  sessions(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'sessions'));
  }
  revokeSession(businessId: string | number, sessionId: string | number) {
    return this.#http.post<ApiResponse<unknown>>(this.b(businessId, 'sessions/revoke'), { sessionId });
  }
  ipAllowlist(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'ip-allowlist'));
  }
  putIpAllowlist(businessId: string | number, ips: string[]) {
    return this.#http.put<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'ip-allowlist'), { ips });
  }
  supportTickets(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'support/tickets'));
  }
  createSupportTicket(businessId: string | number, payload: EnterpriseRecord) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'support/tickets'), payload);
  }
  systemStatus() {
    return this.#http.get<ApiResponse<EnterpriseRecord>>(buildApiUrl('system/status'));
  }
  helpArticles(module?: string) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(buildApiUrl('help/articles'), {
      params: this.params(module ? { module } : {}),
    });
  }
  automations(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'automations'));
  }
  createAutomation(businessId: string | number, payload: EnterpriseRecord) {
    return this.#http.post<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'automations'), payload);
  }
  predictions(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord>>(this.b(businessId, 'insights/predictions'));
  }
  recommendations(businessId: string | number) {
    return this.#http.get<ApiResponse<EnterpriseRecord[]>>(this.b(businessId, 'insights/recommendations'));
  }

  private b(businessId: string | number, path: string): string {
    return buildApiUrl(`businesses/${businessId}/${path}`);
  }

  private params(filters: Record<string, string | number | undefined>): HttpParams {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        params = params.set(key, String(value));
      }
    });
    return params;
  }
}
