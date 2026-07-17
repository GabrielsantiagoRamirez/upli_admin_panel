// Modelos y enums del módulo CIERVO MOVE (panel admin).
// Basado en docs/CIERVO_ADMIN_FRONTEND_ADAPTATION.md.

export enum MoveDriverStatus {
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

/** Categorías de vehículo MOVE (ver guía Flutter). Valores por convención de la plataforma. */
export enum MoveVehicleCategory {
  Moto = 1,
  Economy = 2,
  Comfort = 3,
  Xl = 4,
  Premium = 5,
}

export type MoveDriverStatusName =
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

/** Simulación de tarifa con la config vigente. */
export interface MoveFareCalculateRequest {
  countryCode: string;
  city?: string | null;
  vehicleCategory: number;
  distanceKm: number;
  durationMinutes?: number;
  waitMinutes?: number;
  isNight?: boolean;
  isRain?: boolean;
  isAirport?: boolean;
  highDemandPct?: number;
}

export interface MoveFareCalculateResult {
  suggestedFare?: number;
  minFare?: number;
  maxFare?: number;
  baseFare?: number;
  distanceFare?: number;
  waitFare?: number;
  surchargeAmount?: number;
  currency?: string;
  commissionPct?: number;
  cashbackPct?: number;
  [key: string]: unknown;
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
  id: number | string;
  publicId?: string;
  userId?: number | string;
  fullName?: string;
  phone?: string;
  countryCode?: string;
  city?: string;
  status: number;
  statusName?: string;
  statusReason?: string;
  ratingAvg?: number;
  ratingCount?: number;
  tripsCompleted?: number;
  isOnline?: boolean;
  currentLat?: number;
  currentLng?: number;
  locationUpdatedAt?: string;
  vehicles?: MoveVehicleDto[];
  documents?: MoveDocumentDto[];
}

export interface MoveDriverReviewRequest {
  action: MoveDriverReviewAction;
  reason?: string;
}

export interface MoveItemReviewRequest {
  action: MoveItemReviewAction;
  notes?: string;
}

export interface MoveDriverFilters {
  status?: string;
  countryCode?: string;
  city?: string;
  page?: number;
  pageSize?: number;
  [key: string]: string | number | undefined;
}
