import {
  MoveDriverStatus,
  MoveDocumentStatus,
} from './admin-move.models';
import {
  MoveAdminOnboardingReviewRequest,
  MoveDriverOnboardingStatusDto,
  MoveIdentityOnboardingRequest,
  MoveKnownOnboardingStatus,
  MoveLicenseOnboardingRequest,
  MoveOnboardingReviewAction,
  MoveOnboardingReviewSubject,
  MoveOperationsOnboardingRequest,
  MovePayoutMethod,
  MoveServiceType,
  MoveVehicleDocumentTypeV2,
  MoveVehicleOnboardingRequest,
  MoveVehiclePhotoType,
} from './admin-move-onboarding.models';

export interface MoveValidationIssue {
  field: string;
  code: string;
}

export interface MoveProfileApprovalUx {
  canAttempt: boolean;
  exposedBlockers: string[];
  /** Siempre true: estados de identity/license/vehicle no vienen en el DTO. */
  requiresBackendValidation: true;
}

const KNOWN_STATUSES: readonly MoveKnownOnboardingStatus[] = [
  'Draft',
  'PendingReview',
  'Approved',
  'Rejected',
  'Suspended',
  'Blocked',
];

const ITEM_ACTIONS: readonly MoveOnboardingReviewAction[] = [
  'approve',
  'reject',
  'request-correction',
];

const REASON_ACTIONS: readonly MoveOnboardingReviewAction[] = [
  'reject',
  'request-correction',
  'suspend',
];

export function parseMoveOnboardingStatus(value: unknown): MoveKnownOnboardingStatus | 'Unknown' {
  if (typeof value !== 'string') {
    return 'Unknown';
  }
  const normalized = value.trim().toLowerCase();
  return KNOWN_STATUSES.find((status) => status.toLowerCase() === normalized) ?? 'Unknown';
}

export function normalizeMoveOnboardingStatus(
  dto: MoveDriverOnboardingStatusDto,
): MoveDriverOnboardingStatusDto {
  return {
    ...dto,
    vehicleDocuments: dto.vehicleDocuments ?? [],
    stages: (dto.stages ?? []).map((stage) => ({
      ...stage,
      missing: stage.missing ?? [],
      reasons: stage.reasons ?? [],
    })),
    missing: dto.missing ?? [],
    reasons: dto.reasons ?? [],
  };
}

/** Valida base64 canónico que represente exactamente un rowversion SQL de 8 bytes. */
export function isValidMoveRowVersion(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 64 || !/^[A-Za-z0-9+/]{11}=$/.test(value)) {
    return false;
  }
  try {
    const decoded = atob(value);
    return decoded.length === 8 && btoa(decoded) === value;
  } catch {
    return false;
  }
}

export function canUseMoveReviewAction(
  subject: MoveOnboardingReviewSubject,
  action: MoveOnboardingReviewAction,
): boolean {
  if (subject === MoveOnboardingReviewSubject.Profile) {
    return true;
  }
  if (
    subject === MoveOnboardingReviewSubject.Identity ||
    subject === MoveOnboardingReviewSubject.License ||
    subject === MoveOnboardingReviewSubject.VehicleDocument ||
    subject === MoveOnboardingReviewSubject.Vehicle
  ) {
    return ITEM_ACTIONS.includes(action);
  }
  return false;
}

export function canOfferMoveProfileAction(
  rawStatus: unknown,
  action: MoveOnboardingReviewAction,
): boolean {
  const status = parseMoveOnboardingStatus(rawStatus);
  if (action === 'suspend') {
    return status === 'Approved';
  }
  if (action === 'reactivate') {
    return status === 'Suspended';
  }
  return status === 'PendingReview';
}

export function validateMoveReviewRequest(
  subject: MoveOnboardingReviewSubject,
  request: MoveAdminOnboardingReviewRequest,
): MoveValidationIssue[] {
  const issues: MoveValidationIssue[] = [];
  if (!canUseMoveReviewAction(subject, request.action)) {
    issues.push({ field: 'action', code: 'action_not_allowed_for_subject' });
  }
  const reason = request.reason?.trim() ?? '';
  if (REASON_ACTIONS.includes(request.action) && !reason) {
    issues.push({ field: 'reason', code: 'reason_required' });
  }
  if ((request.reason?.length ?? 0) > 600) {
    issues.push({ field: 'reason', code: 'reason_too_long' });
  }
  if (
    request.action === 'request-correction' &&
    (!request.correctionFields || request.correctionFields.length === 0)
  ) {
    issues.push({ field: 'correctionFields', code: 'correction_fields_required' });
  }
  if (!isValidMoveRowVersion(request.rowVersion)) {
    issues.push({ field: 'rowVersion', code: 'row_version_invalid' });
  }
  return issues;
}

export function validateMoveIdentity(
  value: MoveIdentityOnboardingRequest,
  now = new Date(),
): MoveValidationIssue[] {
  const issues: MoveValidationIssue[] = [];
  lengthBetween(issues, 'firstNames', value.firstNames, 2, 80);
  lengthBetween(issues, 'lastNames', value.lastNames, 2, 80);
  lengthBetween(issues, 'documentType', value.documentType, 2, 20);
  if (!/^[A-Za-z0-9_-]+$/.test(value.documentType)) {
    issues.push({ field: 'documentType', code: 'format' });
  }
  lengthBetween(issues, 'documentNumber', value.documentNumber, 4, 40);
  if (value.countryCode !== 'CO' && value.countryCode !== 'CL') {
    issues.push({ field: 'countryCode', code: 'country_not_supported' });
  }
  lengthBetween(issues, 'city', value.city, 2, 80);
  if (!value.email || value.email.length > 254) {
    issues.push({ field: 'email', code: 'length' });
  }
  if ((value.phone?.length ?? 0) > 30) {
    issues.push({ field: 'phone', code: 'length' });
  }
  const birthDate = parseDateOnly(value.birthDate);
  if (!birthDate || ageAtUtcDate(birthDate, now) < 18) {
    issues.push({ field: 'birthDate', code: 'adult_required' });
  }
  if (!Number.isInteger(value.selfieMediaAssetId) || value.selfieMediaAssetId <= 0) {
    issues.push({ field: 'selfieMediaAssetId', code: 'positive_id_required' });
  }
  if (!value.acceptMoveTerms) {
    issues.push({ field: 'acceptMoveTerms', code: 'terms_required' });
  }
  if (!value.termsVersion || value.termsVersion.length > 40) {
    issues.push({ field: 'termsVersion', code: 'length' });
  }
  if (!/^[a-fA-F0-9]{64}$/.test(value.termsContentHash)) {
    issues.push({ field: 'termsContentHash', code: 'sha256_required' });
  }
  return issues;
}

export function validateMoveLicense(
  value: MoveLicenseOnboardingRequest,
  countryCode: string,
  now = new Date(),
): MoveValidationIssue[] {
  const issues: MoveValidationIssue[] = [];
  lengthBetween(issues, 'number', value.number, 4, 40);
  lengthBetween(issues, 'class', value.class, 1, 20);
  if (!isFutureInstant(value.expiresAt, now)) {
    issues.push({ field: 'expiresAt', code: 'future_expiry_required' });
  }
  if (!Number.isInteger(value.frontMediaAssetId) || value.frontMediaAssetId <= 0) {
    issues.push({ field: 'frontMediaAssetId', code: 'positive_id_required' });
  }
  if (countryCode === 'CO' && (!value.backMediaAssetId || value.backMediaAssetId <= 0)) {
    issues.push({ field: 'backMediaAssetId', code: 'required_for_co' });
  } else if (
    value.backMediaAssetId != null &&
    (!Number.isInteger(value.backMediaAssetId) || value.backMediaAssetId <= 0)
  ) {
    issues.push({ field: 'backMediaAssetId', code: 'positive_id_required' });
  }
  if (
    !Number.isInteger(value.experienceYears) ||
    value.experienceYears < 0 ||
    value.experienceYears > 80
  ) {
    issues.push({ field: 'experienceYears', code: 'range' });
  }
  return issues;
}

export function validateMoveVehicle(
  value: MoveVehicleOnboardingRequest,
  countryCode: string,
  services: readonly MoveServiceType[],
  now = new Date(),
): MoveValidationIssue[] {
  const issues: MoveValidationIssue[] = [];
  if (value.physicalType < 1 || value.physicalType > 5) {
    issues.push({ field: 'physicalType', code: 'range' });
  }
  if (!Number.isInteger(value.serviceCategory) || value.serviceCategory < 1 || value.serviceCategory > 4) {
    issues.push({ field: 'serviceCategory', code: 'range' });
  }
  maxLengthRequired(issues, 'brand', value.brand, 60);
  maxLengthRequired(issues, 'model', value.model, 60);
  const maxYear = now.getUTCFullYear() + 1;
  if (!Number.isInteger(value.year) || value.year < 1950 || value.year > 2100 || value.year > maxYear) {
    issues.push({ field: 'year', code: 'range' });
  }
  maxLengthRequired(issues, 'color', value.color, 40);
  maxLengthRequired(issues, 'plate', value.plate, 16);
  if (
    !Number.isInteger(value.passengerCapacity) ||
    value.passengerCapacity < 1 ||
    value.passengerCapacity > 20
  ) {
    issues.push({ field: 'passengerCapacity', code: 'range' });
  }
  if (value.vin != null && value.vin !== '' && !/^[A-HJ-NPR-Z0-9]{17}$/i.test(value.vin)) {
    issues.push({ field: 'vin', code: 'vin_invalid' });
  }

  if (value.documents.length < 2 || value.documents.length > 4) {
    issues.push({ field: 'documents', code: 'count' });
  }
  const documentTypes = new Set<number>();
  for (const document of value.documents) {
    if (document.type < 1 || document.type > 4) {
      issues.push({ field: 'documents.type', code: 'range' });
    }
    if (documentTypes.has(document.type)) {
      issues.push({ field: 'documents.type', code: 'duplicate' });
    }
    documentTypes.add(document.type);
    if (!Number.isInteger(document.mediaAssetId) || document.mediaAssetId <= 0) {
      issues.push({ field: 'documents.mediaAssetId', code: 'positive_id_required' });
    }
    if (
      document.type === MoveVehicleDocumentTypeV2.Insurance ||
      document.type === MoveVehicleDocumentTypeV2.TechnicalInspection ||
      document.type === MoveVehicleDocumentTypeV2.TaxiAuthorization
    ) {
      if (!document.expiresAt || !isFutureInstant(document.expiresAt, now)) {
        issues.push({ field: 'documents.expiresAt', code: 'future_expiry_required' });
      }
    } else if (document.expiresAt && !isFutureInstant(document.expiresAt, now)) {
      issues.push({ field: 'documents.expiresAt', code: 'expired' });
    }
  }

  requireDocument(issues, documentTypes, MoveVehicleDocumentTypeV2.Registration);
  requireDocument(issues, documentTypes, MoveVehicleDocumentTypeV2.Insurance);
  const vehicleAge = now.getUTCFullYear() - value.year;
  if ((countryCode === 'CO' && vehicleAge >= 6) || (countryCode === 'CL' && vehicleAge >= 1)) {
    requireDocument(issues, documentTypes, MoveVehicleDocumentTypeV2.TechnicalInspection);
  }
  if (services.includes(MoveServiceType.Taxi)) {
    requireDocument(issues, documentTypes, MoveVehicleDocumentTypeV2.TaxiAuthorization);
  }

  const expectedPhotos = new Set<number>([
    MoveVehiclePhotoType.Front,
    MoveVehiclePhotoType.Rear,
    MoveVehiclePhotoType.Left,
    MoveVehiclePhotoType.Right,
    MoveVehiclePhotoType.Interior,
  ]);
  const photoTypes = new Set(value.photos.map((photo) => photo.type));
  const photoAssets = new Set(value.photos.map((photo) => photo.mediaAssetId));
  if (
    value.photos.length !== 5 ||
    photoTypes.size !== 5 ||
    photoAssets.size !== 5 ||
    [...expectedPhotos].some((type) => !photoTypes.has(type)) ||
    value.photos.some((photo) => !Number.isInteger(photo.mediaAssetId) || photo.mediaAssetId <= 0)
  ) {
    issues.push({ field: 'photos', code: 'five_unique_photos_required' });
  }
  return issues;
}

export function validateMoveOperations(value: MoveOperationsOnboardingRequest): MoveValidationIssue[] {
  const issues: MoveValidationIssue[] = [];
  if (value.payoutMethod !== MovePayoutMethod.Wallet && value.payoutMethod !== MovePayoutMethod.ExternalPayout) {
    issues.push({ field: 'payoutMethod', code: 'range' });
  }
  if ((value.externalProviderToken?.length ?? 0) > 1000) {
    issues.push({ field: 'externalProviderToken', code: 'length' });
  }
  if (value.payoutMethod === MovePayoutMethod.ExternalPayout) {
    lengthBetween(issues, 'bank', value.bank ?? '', 2, 80);
    lengthBetween(issues, 'accountType', value.accountType ?? '', 2, 40);
    if (!/^\d{4}$/.test(value.accountLast4 ?? '')) {
      issues.push({ field: 'accountLast4', code: 'last4_required' });
    }
    if (!value.externalProviderToken) {
      issues.push({ field: 'externalProviderToken', code: 'required' });
    }
  }
  maxLengthRequired(issues, 'emergencyName', value.emergencyName, 80);
  maxLengthRequired(issues, 'emergencyPhone', value.emergencyPhone, 30);
  maxLengthRequired(issues, 'emergencyRelationship', value.emergencyRelationship, 40);
  if (value.languages.length > 10) {
    issues.push({ field: 'languages', code: 'max_count' });
  }
  if (!isJsonObject(value.scheduleJson) || value.scheduleJson.length > 2000) {
    issues.push({ field: 'scheduleJson', code: 'json_object_required' });
  }
  if (!inRange(value.radiusKm, 0.1, 200)) {
    issues.push({ field: 'radiusKm', code: 'range' });
  }
  if (!inRange(value.maxDistanceKm, 0.1, 1000)) {
    issues.push({ field: 'maxDistanceKm', code: 'range' });
  }
  if (
    value.services.length < 1 ||
    value.services.length > 11 ||
    new Set(value.services).size !== value.services.length ||
    value.services.some((service) => service < 1 || service > 11)
  ) {
    issues.push({ field: 'services', code: 'range_or_duplicate' });
  }
  return issues;
}

/**
 * Gate UX conservador. Nunca interpreta stage.complete como aprobación ni
 * inventa los estados no expuestos de identidad, licencia o vehículo.
 */
export function evaluateMoveProfileApprovalUx(
  dto: MoveDriverOnboardingStatusDto,
  now = new Date(),
): MoveProfileApprovalUx {
  const normalized = normalizeMoveOnboardingStatus(dto);
  const exposedBlockers = [...(normalized.missing ?? [])];
  if (parseMoveOnboardingStatus(dto.status) !== 'PendingReview') {
    exposedBlockers.push('profile_not_pending_review');
  }
  for (const document of normalized.vehicleDocuments ?? []) {
    if (document.status !== MoveDocumentStatus.Approved) {
      exposedBlockers.push(`vehicle_document_${document.id}_not_approved`);
    }
    if (document.expiresAt && !isFutureInstant(document.expiresAt, now)) {
      exposedBlockers.push(`vehicle_document_${document.id}_expired`);
    }
  }
  return {
    canAttempt: exposedBlockers.length === 0,
    exposedBlockers,
    requiresBackendValidation: true,
  };
}

export function canSetMoveKidsEligibility(profileStatus: number | string): boolean {
  return (
    profileStatus === MoveDriverStatus.Approved ||
    parseMoveOnboardingStatus(profileStatus) === 'Approved'
  );
}

/** Limpia controles; el resultado todavía debe renderizarse como texto, nunca con innerHTML. */
export function sanitizeMoveReviewText(value: unknown): string {
  return typeof value === 'string'
    ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim()
    : '';
}

/** Redacción defensiva para diagnósticos; no sustituye la regla de no loguear payloads. */
export function redactMoveSensitiveForLog(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactMoveSensitiveForLog);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, child]) => [
        key,
        /rowversion|token|hash/i.test(key) ? '[REDACTED]' : redactMoveSensitiveForLog(child),
      ]),
    );
  }
  return value;
}

function lengthBetween(
  issues: MoveValidationIssue[],
  field: string,
  value: string,
  min: number,
  max: number,
): void {
  if (value.length < min || value.length > max) {
    issues.push({ field, code: 'length' });
  }
}

function maxLengthRequired(
  issues: MoveValidationIssue[],
  field: string,
  value: string,
  max: number,
): void {
  if (!value || value.length > max) {
    issues.push({ field, code: 'length' });
  }
}

function parseDateOnly(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

function ageAtUtcDate(birthDate: Date, now: Date): number {
  let age = now.getUTCFullYear() - birthDate.getUTCFullYear();
  if (
    now.getUTCMonth() < birthDate.getUTCMonth() ||
    (now.getUTCMonth() === birthDate.getUTCMonth() && now.getUTCDate() < birthDate.getUTCDate())
  ) {
    age--;
  }
  return age;
}

function isFutureInstant(value: string, now: Date): boolean {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) && timestamp > now.getTime();
}

function requireDocument(
  issues: MoveValidationIssue[],
  present: ReadonlySet<number>,
  type: MoveVehicleDocumentTypeV2,
): void {
  if (!present.has(type)) {
    issues.push({ field: 'documents', code: `required_type_${type}` });
  }
}

function isJsonObject(value: string): boolean {
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed);
  } catch {
    return false;
  }
}

function inRange(value: number, min: number, max: number): boolean {
  return Number.isFinite(value) && value >= min && value <= max;
}
