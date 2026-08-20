/** Contratos informativos móviles y administrativos de MOVE onboarding v2. */

import { MoveVehicleCategoryV2 } from './admin-move.models';

export enum MoveIdentityVerificationStatus {
  Pending = 1,
  Verified = 2,
  Rejected = 3,
}

export enum MoveLicenseStatus {
  Pending = 1,
  Approved = 2,
  Rejected = 3,
  Expired = 4,
}

export enum MoveOnboardingStage {
  Identity = 1,
  License = 2,
  VehicleAndOperations = 3,
}

export enum MovePayoutMethod {
  Wallet = 1,
  ExternalPayout = 2,
}

export enum MoveVehiclePhysicalType {
  Car = 1,
  Motorcycle = 2,
  Suv = 3,
  Van = 4,
  Pickup = 5,
}

export enum MoveVehiclePhotoType {
  Front = 1,
  Rear = 2,
  Left = 3,
  Right = 4,
  Interior = 5,
}

export enum MoveServiceType {
  Economy = 1,
  Taxi = 2,
  Executive = 3,
  SUV = 4,
  Van = 5,
  Tourism = 6,
  Airport = 7,
  Corporate = 8,
  Courier = 9,
  Delivery = 10,
  Errands = 11,
}

export enum MoveVehicleDocumentTypeV2 {
  Registration = 1,
  Insurance = 2,
  TechnicalInspection = 3,
  TaxiAuthorization = 4,
}

export enum MoveOnboardingReviewSubject {
  Identity = 1,
  License = 2,
  VehicleDocument = 3,
  Vehicle = 4,
  Profile = 5,
  KidsEligibility = 6,
}

export type MoveKnownOnboardingStatus =
  | 'Draft'
  | 'PendingReview'
  | 'Approved'
  | 'Rejected'
  | 'Suspended'
  | 'Blocked';

export type MoveOnboardingReviewAction =
  | 'approve'
  | 'reject'
  | 'request-correction'
  | 'suspend'
  | 'reactivate';

/** DTO móvil informativo; el panel Admin nunca debe enviarlo. */
export interface MoveIdentityOnboardingRequest {
  firstNames: string;
  lastNames: string;
  documentType: string;
  documentNumber: string;
  countryCode: string;
  city: string;
  email: string;
  phone?: string | null;
  birthDate: string;
  selfieMediaAssetId: number;
  acceptMoveTerms: boolean;
  termsVersion: string;
  termsContentHash: string;
}

/** DTO móvil informativo; el panel Admin nunca debe enviarlo. */
export interface MoveLicenseOnboardingRequest {
  number: string;
  class: string;
  expiresAt: string;
  frontMediaAssetId: number;
  backMediaAssetId?: number | null;
  experienceYears: number;
}

export interface MoveVehicleDocumentInputV2 {
  type: MoveVehicleDocumentTypeV2;
  mediaAssetId: number;
  expiresAt?: string | null;
}

export interface MoveVehiclePhotoInput {
  type: MoveVehiclePhotoType;
  mediaAssetId: number;
}

/** DTO móvil informativo; el panel Admin nunca debe enviarlo. */
export interface MoveVehicleOnboardingRequest {
  physicalType: MoveVehiclePhysicalType;
  serviceCategory: MoveVehicleCategoryV2;
  brand: string;
  model: string;
  year: number;
  color: string;
  plate: string;
  passengerCapacity: number;
  vin?: string | null;
  documents: MoveVehicleDocumentInputV2[];
  photos: MoveVehiclePhotoInput[];
}

/** DTO móvil informativo; el panel Admin nunca debe enviarlo. */
export interface MoveOperationsOnboardingRequest {
  payoutMethod: MovePayoutMethod;
  externalProviderToken?: string | null;
  bank?: string | null;
  accountType?: string | null;
  accountLast4?: string | null;
  emergencyName: string;
  emergencyPhone: string;
  emergencyRelationship: string;
  languages: string[];
  accessible: boolean;
  pets: boolean;
  airConditioning: boolean;
  luggage: boolean;
  isAvailableNow: boolean;
  scheduleJson: string;
  radiusKm: number;
  maxDistanceKm: number;
  services: MoveServiceType[];
}

export interface MoveAdminOnboardingReviewRequest {
  action: MoveOnboardingReviewAction;
  reason?: string | null;
  correctionFields?: string[];
  rowVersion: string;
}

export interface MoveOnboardingStageDto {
  stage: MoveOnboardingStage | number;
  name: string;
  complete: boolean;
  percentage: number;
  missing?: string[];
  reasons?: string[];
}

export interface MoveOnboardingReviewItemDto {
  id: number;
  type: MoveVehicleDocumentTypeV2 | number;
  status: number;
  expiresAt?: string | null;
  rowVersion?: string | null;
}

export interface MoveDriverOnboardingStatusDto {
  driverId: number;
  /** Nombre string del perfil; puede incorporar valores futuros del backend. */
  status: string;
  percentage: number;
  canSubmit: boolean;
  canGoOnline: boolean;
  maskedDocument?: string | null;
  maskedLicense?: string | null;
  maskedPlate?: string | null;
  vinLast4?: string | null;
  payoutLast4?: string | null;
  currentLicenseId?: number | null;
  vehicleId?: number | null;
  profileRowVersion?: string | null;
  identityRowVersion?: string | null;
  licenseRowVersion?: string | null;
  vehicleRowVersion?: string | null;
  vehicleDocuments?: MoveOnboardingReviewItemDto[];
  stages?: MoveOnboardingStageDto[];
  missing?: string[];
  reasons?: string[];
}
