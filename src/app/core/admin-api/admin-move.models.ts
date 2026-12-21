// Contratos compartidos del módulo CIERVO MOVE (panel admin).
// Fuente contractual vigente: docs/Admin_MOVE_Driver_Onboarding_Prompt.md.

import type { MoveDriverOnboardingStatusDto } from './admin-move-onboarding.models';

export enum MoveDriverStatus {
  Draft = 0,
  PendingReview = 1,
  Approved = 2,
  Rejected = 3,
  Suspended = 4,
  Blocked = 5,
}

export enum MoveVehicleStatus {
  PendingReview = 1,
  Active = 2,
  Rejected = 3,
  Inactive = 4,
}

export enum MoveDocumentStatus {
  Pending = 1,
  Approved = 2,
  Rejected = 3,
  Expired = 4,
}

export enum MoveDocumentType {
  DriverLicense = 1,
  NationalId = 2,
  VehicleRegistration = 3,
  Insurance = 4,
  CriminalRecord = 5,
  ProfilePhoto = 6,
  VehiclePhoto = 7,
  Other = 99,
}

/** Categorías canónicas de servicio/vehículo MOVE v2. */
export enum MoveVehicleCategoryV2 {
  Economy = 1,
  Standard = 2,
  Premium = 3,
  Corporate = 4,
}

/**
 * Categorías históricas del cliente Angular. No deben usarse para DTOs v2:
 * sus valores son incompatibles con MoveVehicleCategory.
 */
export enum MoveVehicleCategory {
  Moto = 1,
  Economy = 2,
  Comfort = 3,
  Xl = 4,
  Premium = 5,
}

/** Nombre explícito recomendado al manipular contratos históricos. */
export { MoveVehicleCategory as LegacyMoveVehicleCategory };

export type MoveDriverStatusName =
  | 'Draft'
  | 'PendingReview'
  | 'Approved'
  | 'Rejected'
  | 'Suspended'
  | 'Blocked';

export type MoveDriverReviewAction =
  | 'approve'
  | 'reject'
  | 'suspend'
  | 'block'
  | 'reactivate';

export type MoveItemReviewAction = 'approve' | 'reject';

export interface ApiResponse<T> {
  status: boolean;
  value: T;
  msg: string;
  errorCode?: string | null;
}

export interface PagedResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ApiProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string[]>;
  correlationId?: string;
  [extension: string]: unknown;
}

/** Banda de distancia usada en el cálculo de tarifa. */
export interface MoveFareBand {
  id?: number | string;
  fromKm: number;
  toKm: number | null;
  perKm: number;
}

export interface MoveFareConfigDto {
  id?: number | string;
  countryCode: string;
  city?: string | null;
  vehicleCategory: number;
  vehicleCategoryName?: string;
  currency: string;
  baseFare: number;
  waitMinuteRate: number;
  airportSurcharge: number;
  nightSurchargePct: number;
  rainSurchargePct: number;
  highDemandMinPct: number;
  highDemandMaxPct: number;
  commissionPct: number;
  cashbackPct: number;
  minOfferPct: number;
  maxOfferPct: number;
  maxCounterOffers: number;
  responseSeconds: number;
  requestExpirySeconds: number;
  roundingUnit: number;
  isActive: boolean;
  bands?: MoveFareBand[];
  updatedAt?: string;
  createdAt?: string;
}

/** Payload del upsert de tarifas: mismo shape que MoveFareConfigDto (bandas obligatorias). */
export type MoveFareUpsertRequest = Omit<
  MoveFareConfigDto,
  'id' | 'vehicleCategoryName' | 'updatedAt' | 'createdAt' | 'bands'
> & { bands: MoveFareBand[] };

export interface MoveFareSetActiveRequest {
  isActive: boolean;
}

export interface MoveVehicleDto {
  id: number | string;
  category: number;
  categoryName?: string;
  plate: string;
  brand?: string;
  model?: string;
  year?: number;
  color?: string;
  seats?: number;
  status: number;
  statusName?: string;
  isDefault?: boolean;
}

export interface MoveDocumentDto {
  id: number | string;
  documentType: number;
  documentTypeName?: string;
  fileUrl?: string;
  documentNumber?: string;
  status: number;
  statusName?: string;
  reviewNotes?: string;
  expiresAt?: string;
}

export interface MoveDriverProfileDto {
  id: number;
  publicId: string;
  userId: number;
  fullName?: string | null;
  phone?: string | null;
  countryCode: string;
  city?: string | null;
  status: number;
  statusName: string;
  statusLabel?: string | null;
  statusReason?: string | null;
  ratingAvg: number;
  ratingCount: number;
  tripsCompleted: number;
  isOnline: boolean;
  isKidsEligible: boolean;
  currentLat?: number | null;
  currentLng?: number | null;
  locationUpdatedAt?: string | null;
  vehicles?: MoveVehicleDto[];
  documents?: MoveDocumentDto[];
  onboarding?: MoveDriverOnboardingStatusDto | null;
}

/** Request legacy-compatible de revisión del perfil. */
export interface MoveAdminDriverReviewRequest {
  action: MoveDriverReviewAction;
  reason?: string | null;
  rowVersion?: string | null;
}

/** Request legacy de revisión de documento/vehículo. */
export interface MoveAdminItemReviewRequest {
  action: MoveItemReviewAction;
  notes?: string | null;
  rowVersion?: string | null;
}

export interface MoveDriverKidsEligibilityRequest {
  isKidsEligible: boolean;
  reason?: string | null;
}

/** @deprecated Usar MoveAdminDriverReviewRequest. */
export type MoveDriverReviewRequest = MoveAdminDriverReviewRequest;
/** @deprecated Usar MoveAdminItemReviewRequest. */
export type MoveItemReviewRequest = MoveAdminItemReviewRequest;
/** @deprecated Usar MoveDriverKidsEligibilityRequest. */
export type MoveKidsEligibilityRequest = MoveDriverKidsEligibilityRequest;

export interface MoveDriverFilters {
  status?: string;
  countryCode?: string;
  city?: string;
  page?: number;
  pageSize?: number;
  [key: string]: string | number | undefined;
}
