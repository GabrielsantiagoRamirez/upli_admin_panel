import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';

export type ModuleRecord = Record<string, unknown>;

@Injectable({ providedIn: 'root' })
export class NonFinancialModulesService {
  #http = inject(HttpClient);

  getNotificationsPreferences() {
    return this.#http.get<ApiResponse<ModuleRecord>>(buildApiUrl('notifications/preferences'));
  }

  updateNotificationsPreferences(payload: ModuleRecord) {
    return this.#http.put<ApiResponse<ModuleRecord>>(buildApiUrl('notifications/preferences'), payload);
  }

  readAllNotifications() {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl('notifications/read-all'), {});
  }

  listNotifications() {
    return this.#http.get<ApiResponse<ModuleRecord[]>>(buildApiUrl('notifications'));
  }

  readNotification(notificationId: string | number) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`notifications/${notificationId}/read`), {});
  }

  listNotificationTemplates() {
    return this.#http.get<ApiResponse<ModuleRecord[]>>(buildApiUrl('admin/notifications/templates'));
  }

  createNotificationTemplate(payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl('admin/notifications/templates'), payload);
  }

  generateQr(payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl('qr/generate'), payload);
  }

  validateQr(payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl('qr/validate'), payload);
  }

  redeemQr(payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl('qr/redeem'), payload);
  }

  myQrScans() {
    return this.#http.get<ApiResponse<ModuleRecord[]>>(buildApiUrl('staff/qr-scans/me'));
  }

  businessQrScans(businessId: string | number) {
    return this.#http.get<ApiResponse<ModuleRecord[]>>(buildApiUrl(`businesses/${businessId}/qr-scans`));
  }

  adminQrScans(filters: Record<string, string | number | undefined> = {}) {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        params = params.set(key, String(value));
      }
    });
    return this.#http.get<ApiResponse<unknown>>(buildApiUrl('admin/qr/scans'), { params });
  }

  getQr(id: string | number) {
    return this.#http.get<ApiResponse<ModuleRecord>>(buildApiUrl(`qr/${id}`));
  }

  listEventTickets(eventId: string | number) {
    return this.#http.get<ApiResponse<ModuleRecord[]>>(buildApiUrl(`events/${eventId}/tickets`));
  }

  createEventTicket(eventId: string | number, payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl(`events/${eventId}/tickets`), payload);
  }

  cancelEventTicket(eventId: string | number, ticketId: string | number) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`events/${eventId}/tickets/${ticketId}/cancel`), {});
  }

  checkinEvent(eventId: string | number, payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl(`events/${eventId}/checkin`), payload);
  }

  validateEventTicketQr(eventId: string | number, payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl(`events/${eventId}/tickets/validate-qr`), payload);
  }

  eventCapacity(eventId: string | number) {
    return this.#http.get<ApiResponse<ModuleRecord>>(buildApiUrl(`events/${eventId}/capacity`));
  }

  listGiftCards() {
    return this.#http.get<ApiResponse<ModuleRecord[]>>(buildApiUrl('gift-cards'));
  }

  createGiftCard(payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl('gift-cards'), payload);
  }

  getGiftCard(id: string | number) {
    return this.#http.get<ApiResponse<ModuleRecord>>(buildApiUrl(`gift-cards/${id}`));
  }

  resendGiftCardPin(id: string | number) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`gift-cards/${id}/pin/resend`), {});
  }

  validateGiftCard(payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl('gift-cards/validate'), payload);
  }

  redeemGiftCard(payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl('gift-cards/redeem'), payload);
  }

  giftCardHistory() {
    return this.#http.get<ApiResponse<ModuleRecord[]>>(buildApiUrl('gift-cards/me/history'));
  }

  listBranches(businessId: string | number) {
    return this.#http.get<ApiResponse<ModuleRecord[]>>(buildApiUrl(`businesses/${businessId}/branches`));
  }

  createBranch(businessId: string | number, payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl(`businesses/${businessId}/branches`), payload);
  }

  updateBranch(businessId: string | number, branchId: string | number, payload: ModuleRecord) {
    return this.#http.put<ApiResponse<ModuleRecord>>(buildApiUrl(`businesses/${businessId}/branches/${branchId}`), payload);
  }

  deleteBranch(businessId: string | number, branchId: string | number) {
    return this.#http.delete<ApiResponse<unknown>>(buildApiUrl(`businesses/${businessId}/branches/${branchId}`));
  }

  listBranchEmployees(businessId: string | number, branchId: string | number) {
    return this.#http.get<ApiResponse<ModuleRecord[]>>(buildApiUrl(`businesses/${businessId}/branches/${branchId}/employees`));
  }

  createBranchEmployee(businessId: string | number, branchId: string | number, payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl(`businesses/${businessId}/branches/${branchId}/employees`), payload);
  }

  listBenefits(businessId: string | number) {
    return this.#http.get<ApiResponse<ModuleRecord[]>>(buildApiUrl(`businesses/${businessId}/benefits`));
  }

  createBenefit(businessId: string | number, payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl(`businesses/${businessId}/benefits`), payload);
  }

  listRewards() {
    return this.#http.get<ApiResponse<ModuleRecord[]>>(buildApiUrl('rewards/catalog'));
  }

  createReward(payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl('rewards'), payload);
  }

  updateReward(rewardId: string | number, payload: ModuleRecord) {
    return this.#http.put<ApiResponse<ModuleRecord>>(buildApiUrl(`rewards/${rewardId}`), payload);
  }

  deleteReward(rewardId: string | number) {
    return this.#http.delete<ApiResponse<unknown>>(buildApiUrl(`rewards/${rewardId}`));
  }

  redeemReward(rewardId: string | number) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl(`rewards/${rewardId}/redeem`), {});
  }

  rewardPoints() {
    return this.#http.get<ApiResponse<ModuleRecord>>(buildApiUrl('rewards/me/points'));
  }

  addRewardPoints(payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl('rewards/me/points/add'), payload);
  }

  rewardHistory() {
    return this.#http.get<ApiResponse<ModuleRecord[]>>(buildApiUrl('rewards/me/history'));
  }

  listCoupons() {
    return this.#http.get<ApiResponse<ModuleRecord[]>>(buildApiUrl('coupons'));
  }

  createCoupon(payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl('coupons'), payload);
  }

  redeemCoupon(couponId: string | number) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl(`coupons/${couponId}/redeem`), {});
  }

  adsAnalytics(adId: string | number) {
    return this.#http.get<ApiResponse<ModuleRecord>>(buildApiUrl(`ads/${adId}/analytics`));
  }

  businessAdsAnalytics(businessId: string | number) {
    return this.#http.get<ApiResponse<ModuleRecord>>(buildApiUrl(`businesses/${businessId}/ads/analytics`));
  }

  adminAdsAnalytics() {
    return this.#http.get<ApiResponse<ModuleRecord>>(buildApiUrl('admin/ads/analytics'));
  }

  submitKyc(payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl('kyc/submit'), payload);
  }

  myKyc() {
    return this.#http.get<ApiResponse<ModuleRecord>>(buildApiUrl('kyc/me'));
  }

  pendingKyc() {
    return this.#http.get<ApiResponse<ModuleRecord[]>>(buildApiUrl('admin/kyc/pending'));
  }

  approveKyc(kycId: string | number) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/kyc/${kycId}/approve`), {});
  }

  rejectKyc(kycId: string | number, reason: string) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/kyc/${kycId}/reject`), { reason });
  }

  fraudAlerts() {
    return this.#http.get<ApiResponse<ModuleRecord[]>>(buildApiUrl('admin/fraud/alerts'));
  }

  riskScore(userId: string | number) {
    return this.#http.get<ApiResponse<ModuleRecord>>(buildApiUrl(`admin/fraud/users/${userId}/score`));
  }

  resolveFraudAlert(alertId: string | number) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/fraud/alerts/${alertId}/resolve`), {});
  }

  riskBlock(userId: string | number, reason: string) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/users/${userId}/risk-block`), { reason });
  }

  riskUnblock(userId: string | number) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/users/${userId}/risk-unblock`), {});
  }

  searchChat(conversationId: string | number, query: string) {
    const params = new HttpParams().set('query', query);
    return this.#http.get<ApiResponse<ModuleRecord[]>>(buildApiUrl(`chat/conversations/${conversationId}/search`), { params });
  }

  moderateChatMessage(messageId: string | number, payload: ModuleRecord) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/chat/messages/${messageId}/moderate`), payload);
  }

  report(type: string) {
    return this.#http.get<ApiResponse<ModuleRecord>>(buildApiUrl(`admin/reports/${type}`));
  }

  pendingModeration() {
    return this.#http.get<ApiResponse<ModuleRecord>>(buildApiUrl('admin/moderation/pending'));
  }

  approveModeration(itemId: string | number) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/moderation/${itemId}/approve`), {});
  }

  rejectModeration(itemId: string | number, reason: string) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl(`admin/moderation/${itemId}/reject`), { reason });
  }

  myTransportCards() {
    return this.#http.get<ApiResponse<ModuleRecord[]>>(buildApiUrl('transport/cards/me'));
  }

  createTransportCard(payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl('transport/cards'), payload);
  }

  validateTransport(payload: ModuleRecord) {
    return this.#http.post<ApiResponse<ModuleRecord>>(buildApiUrl('transport/validate'), payload);
  }

  transportDiscounts() {
    return this.#http.get<ApiResponse<ModuleRecord[]>>(buildApiUrl('transport/discounts'));
  }
}
