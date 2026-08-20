import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse, PagedResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import {
  BusinessCandidate, CategoryCandidate, ChildProfile, ChildProfileRequest, CreateKidAccountRequest,
  Id, KidAuditItem, KidDeviceRegistration, KidDeviceRegistrationRequest, KidGeofence,
  KidGeofenceRequest, KidSchedule, KidSecurityAttempt, KidsSecurityStatus, KidCardStatus, MasterDashboard,
  MerchantRule, PaymentExecutionRequest, PaymentRequest, PaymentTokenCredentials, PaymentTokenIssued,
  ReservationPolicy, SpendingLimits, KidsPaymentSessionEventPage,
} from './master-kids.models';

type R<T> = ApiResponse<T>;

@Injectable({ providedIn: 'root' })
export class MasterKidsService {
  readonly #http = inject(HttpClient);

  dashboard() { return this.#http.get<R<MasterDashboard>>(this.url('v1/master/dashboard')); }

  children() { return this.#http.get<R<ChildProfile[]>>(this.url('guardians/children')); }
  child(id: Id) { return this.#http.get<R<ChildProfile>>(this.url(`guardians/children/${id}`)); }
  createChild(body: ChildProfileRequest) { return this.#http.post<R<ChildProfile>>(this.url('guardians/children'), body); }
  updateChild(id: Id, body: ChildProfileRequest) { return this.#http.put<R<ChildProfile>>(this.url(`guardians/children/${id}`), body); }
  deleteChild(id: Id) { return this.#http.delete<R<unknown>>(this.url(`guardians/children/${id}`)); }
  createAccount(kidId: Id, body: CreateKidAccountRequest) {
    return this.#http.post<R<unknown>>(this.url(`v1/master/kids/${kidId}/account`), body);
  }
  setAccountStatus(kidId: Id, loginEnabled: boolean) {
    return this.#http.patch<R<unknown>>(this.url(`guardians/children/${kidId}/account/status`), { loginEnabled });
  }
  updatePin(kidId: Id, pin: string) {
    return this.#http.put<R<unknown>>(this.url(`guardians/children/${kidId}/account/pin`), { pin });
  }
  addSecondaryAdmin(kidId: Id, secondaryUserId: Id) {
    return this.#http.post<R<unknown>>(this.url(`v1/master/kids/${kidId}/secondary-admin`), { secondaryUserId });
  }
  removeSecondaryAdmin(kidId: Id, secondaryUserId: Id) {
    return this.#http.delete<R<unknown>>(this.url(`v1/master/kids/${kidId}/secondary-admin/${secondaryUserId}`));
  }

  devices(kidId: Id) { return this.#http.get<R<KidDeviceRegistration[]>>(this.url(`v1/master/kids/${kidId}/devices`)); }
  preregisterDevice(kidId: Id, body: KidDeviceRegistrationRequest) {
    return this.#http.post<R<KidDeviceRegistration>>(this.url(`v1/master/kids/${kidId}/devices`), body);
  }
  approveDevice(kidId: Id, registrationId: Id) {
    return this.#http.post<R<KidDeviceRegistration>>(this.url(`v1/master/kids/${kidId}/devices/${registrationId}/approve`), {});
  }
  revokeDevice(kidId: Id, registrationId: Id) {
    return this.#http.post<R<KidDeviceRegistration>>(this.url(`v1/master/kids/${kidId}/devices/${registrationId}/revoke`), {});
  }

  limits(kidId: Id) { return this.#http.get<R<SpendingLimits>>(this.url(`kids/${kidId}/rules/limits`)); }
  saveLimits(kidId: Id, body: Pick<SpendingLimits, 'dailyLimit' | 'weeklyLimit' | 'monthlyLimit' | 'currency'>) {
    return this.#http.put<R<SpendingLimits>>(this.url(`kids/${kidId}/rules/limits`), body);
  }
  categories(kidId: Id) { return this.#http.get<R<number[]>>(this.url(`kids/${kidId}/rules/categories`)); }
  saveCategories(kidId: Id, ids: number[]) {
    return this.#http.post<R<number[]>>(this.url(`kids/${kidId}/rules/categories`), ids);
  }
  categoryCandidates(kidId: Id) {
    return this.#http.get<R<CategoryCandidate[]>>(this.url(`kids/${kidId}/category-candidates`));
  }
  merchants(kidId: Id) { return this.#http.get<R<MerchantRule[]>>(this.url(`kids/${kidId}/rules/merchants`)); }
  addMerchant(kidId: Id, businessId: Id) {
    return this.#http.post<R<MerchantRule>>(this.url(`kids/${kidId}/rules/merchants`), { businessId });
  }
  removeMerchant(kidId: Id, merchantId: Id) {
    return this.#http.delete<R<unknown>>(this.url(`kids/${kidId}/rules/merchants/${merchantId}`));
  }
  businessCandidates(kidId: Id, query = '', city = '', categoryId?: Id, page = 1, pageSize = 20) {
    let params = new HttpParams().set('query', query).set('city', city).set('page', page).set('pageSize', pageSize);
    if (categoryId != null && categoryId !== '') params = params.set('categoryId', String(categoryId));
    return this.#http.get<R<PagedResponse<BusinessCandidate> | BusinessCandidate[]>>(
      this.url(`kids/${kidId}/business-candidates`), { params });
  }
  schedule(kidId: Id) { return this.#http.get<R<KidSchedule>>(this.url(`kids/${kidId}/rules/schedules`)); }
  saveSchedule(kidId: Id, body: KidSchedule) {
    return this.#http.put<R<KidSchedule>>(this.url(`kids/${kidId}/rules/schedules`), body);
  }
  geofences(kidId: Id) { return this.#http.get<R<KidGeofence[]>>(this.url(`kids/${kidId}/rules/geofences`)); }
  addGeofence(kidId: Id, body: KidGeofenceRequest) {
    return this.#http.post<R<KidGeofence>>(this.url(`kids/${kidId}/rules/geofences`), body);
  }
  updateGeofence(kidId: Id, id: Id, body: KidGeofenceRequest) {
    return this.#http.put<R<KidGeofence>>(this.url(`kids/${kidId}/rules/geofences/${id}`), body);
  }
  deleteGeofence(kidId: Id, id: Id) {
    return this.#http.delete<R<unknown>>(this.url(`kids/${kidId}/rules/geofences/${id}`));
  }
  blockedMerchants(kidId: Id) {
    return this.#http.get<R<MerchantRule[]>>(this.url(`kids/${kidId}/rules/blocked-merchants`));
  }
  blockMerchant(kidId: Id, businessId: Id, reason?: string) {
    return this.#http.post<R<MerchantRule>>(this.url(`kids/${kidId}/rules/blocked-merchants`), { businessId, reason });
  }
  unblockMerchant(kidId: Id, merchantId: Id) {
    return this.#http.delete<R<unknown>>(this.url(`kids/${kidId}/rules/blocked-merchants/${merchantId}`));
  }

  attempts(kidId: Id) {
    return this.#http.get<R<KidSecurityAttempt[]>>(this.url(`v1/kids/security/attempts/${kidId}`));
  }
  resetAttempts(kidId: Id) {
    return this.#http.post<R<KidsSecurityStatus>>(this.url('v1/master/security/reset-attempts'), { kidId });
  }
  blockAll(kidId: Id, reason: string) {
    return this.#http.post<R<KidsSecurityStatus>>(this.url('v1/security/block-all'), { kidId, reason });
  }
  unblockAll(kidId: Id, reason: string) {
    return this.#http.post<R<KidsSecurityStatus>>(this.url('v1/security/unblock-all'), { kidId, reason });
  }
  cardStatus(kidId: Id) {
    return this.#http.get<R<KidCardStatus>>(this.url(`kids/${kidId}/card/status`));
  }
  blockCard(kidId: Id) {
    return this.#http.post<R<KidCardStatus>>(this.url(`kids/${kidId}/card/block`), {});
  }
  unblockCard(kidId: Id) {
    return this.#http.post<R<KidCardStatus>>(this.url(`kids/${kidId}/card/unblock`), {});
  }
  enableCard(kidId: Id) {
    return this.#http.post<R<KidCardStatus>>(this.url(`kids/${kidId}/card/enable`), {});
  }
  disableCard(kidId: Id) {
    return this.#http.post<R<KidCardStatus>>(this.url(`kids/${kidId}/card/disable`), {});
  }
  blockPhysicalNfc(kidId: Id, physicalCardId: Id) {
    return this.#http.post<R<unknown>>(
      this.url(`guardians/children/${kidId}/nfc/physical/${encodeURIComponent(String(physicalCardId))}/block`), {});
  }
  unblockPhysicalNfc(kidId: Id, physicalCardId: Id) {
    return this.#http.post<R<unknown>>(
      this.url(`guardians/children/${kidId}/nfc/physical/${encodeURIComponent(String(physicalCardId))}/unblock`), {});
  }
  enableNfc(kidId: Id, physicalCardId: Id) {
    return this.#http.post<R<unknown>>(this.url(`v1/master/kids/${kidId}/nfc/${encodeURIComponent(String(physicalCardId))}/enable`), {});
  }
  disableNfc(kidId: Id, physicalCardId: Id) {
    return this.#http.post<R<unknown>>(this.url(`v1/master/kids/${kidId}/nfc/${encodeURIComponent(String(physicalCardId))}/disable`), {});
  }

  paymentInbox() {
    return this.#http.get<R<PaymentRequest[]>>(this.url('v1/master/payment-requests/pending'));
  }
  approvePayment(id: Id) {
    return this.#http.post<R<PaymentRequest>>(this.url(`v1/master/payment-requests/${id}/approve`), {});
  }
  rejectPayment(id: Id, reason: string) {
    return this.#http.post<R<PaymentRequest>>(this.url(`v1/master/payment-requests/${id}/reject`), { reason });
  }
  reservationPolicy(commerceId: Id) {
    return this.#http.get<R<ReservationPolicy>>(this.url(`v1/commerce/${commerceId}/reservation-policy`));
  }
  acceptReservationPolicy(paymentRequestId: Id, commerceId: Id, policyVersion: number, idempotencyKey: string) {
    return this.#http.post<R<unknown>>(this.url('v1/master/reservation-policy/accept'),
      { paymentRequestId, commerceId, policyVersion, idempotencyKey });
  }
  issueToken(paymentRequestId: Id, idempotencyKey: string) {
    return this.#http.post<R<PaymentTokenIssued>>(this.url('v1/payment/token'), { paymentRequestId, idempotencyKey });
  }
  validateToken(body: PaymentTokenCredentials) {
    return this.#http.post<R<unknown>>(this.url('v1/payment/token/validate'), body);
  }
  executePayment(body: PaymentExecutionRequest) {
    return this.#http.post<R<unknown>>(this.url('v1/payment/execute'), body);
  }
  paymentSessionEvents(paymentSessionId: string, cursor = 0, take = 100) {
    const params = new HttpParams().set('cursor', cursor).set('take', Math.min(200, Math.max(1, take)));
    return this.#http.get<R<KidsPaymentSessionEventPage>>(
      this.url(`kids/payments/${encodeURIComponent(paymentSessionId)}/events/poll`),
      { params }
    );
  }

  audit(kidId: Id | '', page = 1, pageSize = 50) {
    let params = new HttpParams().set('page', page).set('pageSize', pageSize);
    if (kidId !== '') params = params.set('kidId', String(kidId));
    return this.#http.get<R<PagedResponse<KidAuditItem>>>(this.url('v1/audit/kids'), { params });
  }
  exportAudit(kidId: Id | '') {
    let params = new HttpParams();
    if (kidId !== '') params = params.set('kidId', String(kidId));
    return this.#http.get(this.url('v1/audit/export'), {
      params, observe: 'response', responseType: 'blob',
      headers: { Accept: 'text/csv' },
    });
  }

  private url(path: string): string { return buildApiUrl(path); }
}
