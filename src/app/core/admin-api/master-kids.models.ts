import { PagedResponse } from './api-response.models';

export type Id = number | string;

export interface ChildProfile {
  id: Id;
  firstName: string;
  lastName: string;
  birthDate: string;
  age: number;
  relationshipType: number;
  isPrimaryGuardian: boolean;
  isActive: boolean;
  allowedBusinessesCount: number;
  allowedCategoriesCount: number;
  photoUrl?: string | null;
  documentType?: string | null;
  documentNumber?: string | null;
  kidsPublicId?: string | null;
  hasKidAccount: boolean;
  kidUsername?: string | null;
  countryCode?: string | null;
  [key: string]: unknown;
}

export interface ChildProfileRequest {
  firstName: string;
  lastName: string;
  birthDate: string;
  relationshipType: number;
  documentType?: string;
  documentNumber?: string;
  medicalNotes?: string;
  isPrimaryGuardian: boolean;
}

export interface CreateKidAccountRequest { username: string; pin: string; loginMethod?: string; }
export interface KidDeviceRegistrationRequest {
  firebaseUid: string;
  deviceId: string;
  platform?: string;
  appVersion?: string;
}
export interface KidDeviceRegistration {
  id: Id;
  kidId: Id;
  deviceId: string;
  platform?: string | null;
  appVersion?: string | null;
  approved: boolean;
  revoked: boolean;
  registeredAt: string;
  approvedAt?: string | null;
  lastSeenAt?: string | null;
  [key: string]: unknown;
}

export interface SpendingLimits {
  id?: Id;
  childProfileId?: Id;
  guardianUserId?: Id;
  dailyLimit: number | null;
  weeklyLimit: number | null;
  monthlyLimit: number | null;
  currency: string;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string | null;
  [key: string]: unknown;
}
export interface KidSchedule { timezone: string; scheduleJson: string; isActive: boolean; [key: string]: unknown; }
export interface ScheduleWindow { day: number; startMinutes: number; endMinutes: number; }
export interface KidGeofence {
  id: Id; name: string; centerLatitude: number; centerLongitude: number;
  radiusMeters: number; isActive: boolean; [key: string]: unknown;
}
export interface KidGeofenceRequest {
  name: string; centerLatitude: number; centerLongitude: number; radiusMeters: number;
}
export interface MerchantRule { id?: Id; businessId: Id; reason?: string | null; [key: string]: unknown; }
export interface CategoryCandidate { id: Id; name?: string; [key: string]: unknown; }
export interface BusinessCandidate { id: Id; name?: string; city?: string; [key: string]: unknown; }

export interface KidSecurityAttempt {
  id: Id; kidId: Id; attemptType: string; resourceId?: string | null;
  restrictive: boolean; reasonCode?: string | null; createdAt: string;
}
export interface KidsSecurityStatus {
  kidId: Id; status: string; loginLocked: boolean; walletLocked: boolean;
  cardsLocked: boolean; nfcInstrumentsLocked: boolean; tokensRevoked: boolean; changedAt?: string | null;
}

export enum PaymentRequestStatus {
  Pending = 1, Approved, Rejected, Expired, Cancelled, Paid, Failed
}
export interface PaymentRequest {
  id: Id; requesterUserId: Id; payerUserId: Id; targetUserId?: Id | null; businessId?: Id | null;
  amount: number; currency: string; description?: string | null; purpose: string;
  status: PaymentRequestStatus; statusLabel: string; requesterUsername: string; requesterName: string;
  requesterCiervoUserCode: string; expiresAt?: string | null; approvedAt?: string | null;
  rejectedAt?: string | null; rejectedReason?: string | null; paidAt?: string | null;
  failedAt?: string | null; createdAt: string; updatedAt?: string | null;
  [key: string]: unknown;
}
export interface ReservationPolicy { version?: number; policyVersion?: number; requiresAcceptance?: boolean; [key: string]: unknown; }
export interface PaymentTokenIssued {
  authorizationId: Id; paymentRequestId: Id; commerceId: Id; amount: number; currency: string;
  token?: string | null; pin?: string | null; expiresAt: string; secretShown: boolean;
}
export interface PaymentTokenCredentials { token: string; pin: string; }
export interface PaymentExecutionRequest extends PaymentTokenCredentials {
  idempotencyKey: string; latitude?: number; longitude?: number;
}

export interface KidsPaymentSessionEvent {
  cursor: number;
  type: string;
  payloadJson?: string | null;
  createdAt: string;
  [key: string]: unknown;
}
export interface KidsPaymentSessionEventPage {
  nextCursor: number;
  hasMore: boolean;
  items: KidsPaymentSessionEvent[];
  [key: string]: unknown;
}

export interface KidAuditItem {
  id: Id; kidId: Id; action: string; resourceType: string; resourceId?: string | null; createdAt: string;
}
export type KidAuditPage = PagedResponse<KidAuditItem>;

export interface MasterDashboard {
  availableBalance: number; currency: string; pendingRequests: number; approvedRequests: number;
  rejectedRequests: number; paymentAttempts: number; restrictiveAttempts: number; blockedAccounts: number;
  averageApprovalMinutes?: number | null; frequentBusinesses: unknown[]; authorizedLocations: unknown[];
  alerts: unknown[]; spendByCategory: unknown[]; generatedAt: string; [key: string]: unknown;
}
