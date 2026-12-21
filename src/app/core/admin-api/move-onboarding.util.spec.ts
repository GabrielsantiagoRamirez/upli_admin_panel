import { MoveDocumentStatus, MoveDriverStatus } from './admin-move.models';
import {
  MoveAdminOnboardingReviewRequest,
  MoveDriverOnboardingStatusDto,
  MoveIdentityOnboardingRequest,
  MoveOnboardingReviewAction,
  MoveOnboardingReviewSubject,
  MoveOperationsOnboardingRequest,
  MovePayoutMethod,
  MoveServiceType,
  MoveVehicleDocumentTypeV2,
  MoveVehicleOnboardingRequest,
  MoveVehiclePhotoType,
  MoveVehiclePhysicalType,
} from './admin-move-onboarding.models';
import {
  canOfferMoveProfileAction,
  canSetMoveKidsEligibility,
  canUseMoveReviewAction,
  evaluateMoveProfileApprovalUx,
  isValidMoveRowVersion,
  normalizeMoveOnboardingStatus,
  parseMoveOnboardingStatus,
  redactMoveSensitiveForLog,
  sanitizeMoveReviewText,
  validateMoveIdentity,
  validateMoveLicense,
  validateMoveOperations,
  validateMoveReviewRequest,
  validateMoveVehicle,
} from './move-onboarding.util';

describe('MOVE onboarding v2 contract rules', () => {
  const now = new Date('2026-07-18T12:00:00Z');

  const validIdentity = (): MoveIdentityOnboardingRequest => ({
    firstNames: 'Persona',
    lastNames: 'Demostración',
    documentType: 'CC',
    documentNumber: 'DEMO0001',
    countryCode: 'CO',
    city: 'Bogotá',
    email: 'persona@example.invalid',
    phone: null,
    birthDate: '1990-05-20',
    selfieMediaAssetId: 101,
    acceptMoveTerms: true,
    termsVersion: 'release-terms-version',
    termsContentHash: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  });

  const validVehicle = (): MoveVehicleOnboardingRequest => ({
    physicalType: MoveVehiclePhysicalType.Car,
    serviceCategory: 1,
    brand: 'Marca demo',
    model: 'Modelo demo',
    year: 2024,
    color: 'Blanco',
    plate: 'ABC123',
    passengerCapacity: 4,
    vin: '1HGCM82633A000001',
    documents: [
      { type: MoveVehicleDocumentTypeV2.Registration, mediaAssetId: 104, expiresAt: null },
      { type: MoveVehicleDocumentTypeV2.Insurance, mediaAssetId: 105, expiresAt: '2028-12-31T23:59:59Z' },
    ],
    photos: [
      { type: MoveVehiclePhotoType.Front, mediaAssetId: 108 },
      { type: MoveVehiclePhotoType.Rear, mediaAssetId: 109 },
      { type: MoveVehiclePhotoType.Left, mediaAssetId: 110 },
      { type: MoveVehiclePhotoType.Right, mediaAssetId: 111 },
      { type: MoveVehiclePhotoType.Interior, mediaAssetId: 112 },
    ],
  });

  const validOperations = (): MoveOperationsOnboardingRequest => ({
    payoutMethod: MovePayoutMethod.Wallet,
    externalProviderToken: null,
    bank: null,
    accountType: null,
    accountLast4: null,
    emergencyName: 'Contacto Demo',
    emergencyPhone: '+573000000001',
    emergencyRelationship: 'Familiar',
    languages: ['es'],
    accessible: false,
    pets: true,
    airConditioning: true,
    luggage: true,
    isAvailableNow: false,
    scheduleJson: '{"timezone":"America/Bogota","windows":[]}',
    radiusKm: 20,
    maxDistanceKm: 100,
    services: [MoveServiceType.Economy],
  });

  it('parsea status sin depender de casing y tolera valores futuros', () => {
    expect(parseMoveOnboardingStatus(' pendingreview ')).toBe('PendingReview');
    expect(parseMoveOnboardingStatus('APProved')).toBe('Approved');
    expect(parseMoveOnboardingStatus('FutureBackendStatus')).toBe('Unknown');
    expect(parseMoveOnboardingStatus(null)).toBe('Unknown');
  });

  it('normaliza arrays omitidos sin alterar el status desconocido', () => {
    const normalized = normalizeMoveOnboardingStatus({
      driverId: 25,
      status: 'FutureBackendStatus',
      percentage: 25,
      canSubmit: false,
      canGoOnline: false,
      stages: [{ stage: 1, name: 'Identity', complete: false, percentage: 50 }],
    });
    expect(normalized.status).toBe('FutureBackendStatus');
    expect(normalized.vehicleDocuments).toEqual([]);
    expect(normalized.missing).toEqual([]);
    expect(normalized.reasons).toEqual([]);
    expect(normalized.stages?.[0].missing).toEqual([]);
  });

  it('acepta únicamente rowVersion base64 canónico de ocho bytes', () => {
    expect(isValidMoveRowVersion('AAAAAAAAAAE=')).toBeTrue();
    expect(isValidMoveRowVersion('AAAAAAAAAAA=')).toBeTrue();
    expect(isValidMoveRowVersion('AAAAAA==')).toBeFalse();
    expect(isValidMoveRowVersion('not-base64!!')).toBeFalse();
    expect(isValidMoveRowVersion('AAAAAAAAAAE')).toBeFalse();
    expect(isValidMoveRowVersion('AAAAAAAAAAE=\n')).toBeFalse();
  });

  it('aplica la matriz exacta de acción por sujeto', () => {
    const itemSubjects = [
      MoveOnboardingReviewSubject.Identity,
      MoveOnboardingReviewSubject.License,
      MoveOnboardingReviewSubject.VehicleDocument,
      MoveOnboardingReviewSubject.Vehicle,
    ];
    const itemActions: MoveOnboardingReviewAction[] = ['approve', 'reject', 'request-correction'];
    for (const subject of itemSubjects) {
      for (const action of itemActions) {
        expect(canUseMoveReviewAction(subject, action)).withContext(`${subject}/${action}`).toBeTrue();
      }
      expect(canUseMoveReviewAction(subject, 'suspend')).toBeFalse();
      expect(canUseMoveReviewAction(subject, 'reactivate')).toBeFalse();
    }
    expect(canUseMoveReviewAction(MoveOnboardingReviewSubject.Profile, 'suspend')).toBeTrue();
    expect(canUseMoveReviewAction(MoveOnboardingReviewSubject.Profile, 'reactivate')).toBeTrue();
    expect(canUseMoveReviewAction(MoveOnboardingReviewSubject.KidsEligibility, 'approve')).toBeFalse();
  });

  it('valida razón, correctionFields y rowVersion de reviews v2', () => {
    const invalid: MoveAdminOnboardingReviewRequest = {
      action: 'request-correction',
      reason: ' ',
      correctionFields: [],
      rowVersion: 'invalid',
    };
    expect(validateMoveReviewRequest(MoveOnboardingReviewSubject.License, invalid).map((issue) => issue.code))
      .toEqual(['reason_required', 'correction_fields_required', 'row_version_invalid']);
    expect(validateMoveReviewRequest(MoveOnboardingReviewSubject.License, {
      ...invalid,
      reason: 'La imagen ficticia no es legible.',
      correctionFields: ['license.frontMediaAssetId'],
      rowVersion: 'AAAAAAAAAAE=',
    })).toEqual([]);
    expect(validateMoveReviewRequest(MoveOnboardingReviewSubject.Identity, {
      action: 'suspend',
      reason: 'Razón ficticia.',
      rowVersion: 'AAAAAAAAAAE=',
    })[0].code).toBe('action_not_allowed_for_subject');
  });

  it('solo ofrece transiciones de perfil observables y válidas', () => {
    expect(canOfferMoveProfileAction('PendingReview', 'approve')).toBeTrue();
    expect(canOfferMoveProfileAction('PendingReview', 'request-correction')).toBeTrue();
    expect(canOfferMoveProfileAction('Approved', 'suspend')).toBeTrue();
    expect(canOfferMoveProfileAction('Suspended', 'reactivate')).toBeTrue();
    expect(canOfferMoveProfileAction('UnknownFuture', 'approve')).toBeFalse();
    expect(canOfferMoveProfileAction('Draft', 'approve')).toBeFalse();
  });

  it('valida identidad CO/CL, mayoría de edad, términos y media', () => {
    expect(validateMoveIdentity(validIdentity(), now)).toEqual([]);
    expect(validateMoveIdentity({ ...validIdentity(), countryCode: 'co' }, now)
      .some((issue) => issue.code === 'country_not_supported')).toBeTrue();
    expect(validateMoveIdentity({ ...validIdentity(), birthDate: '2008-07-19' }, now)
      .some((issue) => issue.code === 'adult_required')).toBeTrue();
    expect(validateMoveIdentity({ ...validIdentity(), birthDate: '2008-07-18' }, now)
      .some((issue) => issue.code === 'adult_required')).toBeFalse();
    expect(validateMoveIdentity({ ...validIdentity(), termsContentHash: 'abc' }, now)
      .some((issue) => issue.code === 'sha256_required')).toBeTrue();
  });

  it('exige reverso de licencia en CO y vigencia futura en ambos países', () => {
    const license = {
      number: 'LIC-DEMO-0001',
      class: 'B1',
      expiresAt: '2030-12-31T23:59:59Z',
      frontMediaAssetId: 102,
      backMediaAssetId: null,
      experienceYears: 5,
    };
    expect(validateMoveLicense(license, 'CO', now).map((issue) => issue.code)).toContain('required_for_co');
    expect(validateMoveLicense(license, 'CL', now)).toEqual([]);
    expect(validateMoveLicense({ ...license, expiresAt: '2020-01-01T00:00:00Z' }, 'CL', now)
      .map((issue) => issue.code)).toContain('future_expiry_required');
  });

  it('valida documentos CO/CL por antigüedad, Taxi y expiración', () => {
    expect(validateMoveVehicle(validVehicle(), 'CO', [MoveServiceType.Economy], now)).toEqual([]);
    expect(validateMoveVehicle(validVehicle(), 'CL', [MoveServiceType.Economy], now)
      .map((issue) => issue.code)).toContain('required_type_3');
    expect(validateMoveVehicle(validVehicle(), 'CO', [MoveServiceType.Taxi], now)
      .map((issue) => issue.code)).toContain('required_type_4');
    const expired = validVehicle();
    expired.documents[1].expiresAt = '2020-01-01T00:00:00Z';
    expect(validateMoveVehicle(expired, 'CO', [MoveServiceType.Economy], now)
      .map((issue) => issue.code)).toContain('future_expiry_required');
  });

  it('exige cinco fotos con tipos y assets únicos', () => {
    const vehicle = validVehicle();
    vehicle.photos[4] = { type: MoveVehiclePhotoType.Front, mediaAssetId: 108 };
    expect(validateMoveVehicle(vehicle, 'CO', [MoveServiceType.Economy], now)
      .map((issue) => issue.code)).toContain('five_unique_photos_required');
  });

  it('valida Wallet y payout externo sin pedir cuenta completa', () => {
    expect(validateMoveOperations(validOperations())).toEqual([]);
    const external = {
      ...validOperations(),
      payoutMethod: MovePayoutMethod.ExternalPayout,
      externalProviderToken: 'provider-demo-token',
      bank: 'Banco Demo',
      accountType: 'Ahorros',
      accountLast4: '1234',
    };
    expect(validateMoveOperations(external)).toEqual([]);
    expect(validateMoveOperations({ ...external, accountLast4: '12345' })
      .map((issue) => issue.code)).toContain('last4_required');
    expect(validateMoveOperations({ ...validOperations(), services: [] })
      .map((issue) => issue.code)).toContain('range_or_duplicate');
    expect(validateMoveOperations({ ...validOperations(), scheduleJson: '[]' })
      .map((issue) => issue.code)).toContain('json_object_required');
  });

  it('mantiene el gate UX conservador sin inferir status desde stages', () => {
    const dto: MoveDriverOnboardingStatusDto = {
      driverId: 25,
      status: 'PendingReview',
      percentage: 100,
      canSubmit: false,
      canGoOnline: false,
      stages: [{ stage: 1, name: 'Identity', complete: true, percentage: 100 }],
      vehicleDocuments: [{
        id: 31,
        type: 1,
        status: MoveDocumentStatus.Approved,
        expiresAt: '2028-01-01T00:00:00Z',
        rowVersion: 'AAAAAAAAAAE=',
      }],
    };
    const gate = evaluateMoveProfileApprovalUx(dto, now);
    expect(gate.canAttempt).toBeTrue();
    expect(gate.requiresBackendValidation).toBeTrue();
    expect(gate.exposedBlockers).toEqual([]);

    const blocked = evaluateMoveProfileApprovalUx({
      ...dto,
      missing: ['current_move_terms'],
      vehicleDocuments: [{ ...dto.vehicleDocuments![0], status: MoveDocumentStatus.Expired }],
    }, now);
    expect(blocked.canAttempt).toBeFalse();
    expect(blocked.exposedBlockers).toContain('current_move_terms');
    expect(blocked.exposedBlockers).toContain('vehicle_document_31_not_approved');
  });

  it('habilita Kids solo después de Approved, sin activar nada automáticamente', () => {
    expect(canSetMoveKidsEligibility(MoveDriverStatus.Approved)).toBeTrue();
    expect(canSetMoveKidsEligibility('approved')).toBeTrue();
    expect(canSetMoveKidsEligibility(MoveDriverStatus.PendingReview)).toBeFalse();
    expect(canSetMoveKidsEligibility('FutureStatus')).toBeFalse();
  });

  it('sanea controles y redacta rowVersion/tokens/hashes de diagnósticos', () => {
    expect(sanitizeMoveReviewText('  razón\u0000 ficticia  ')).toBe('razón ficticia');
    const redacted = redactMoveSensitiveForLog({
      action: 'approve',
      rowVersion: 'AAAAAAAAAAE=',
      nested: { externalProviderToken: 'secret', termsContentHash: 'secret' },
    }) as Record<string, unknown>;
    expect(redacted['rowVersion']).toBe('[REDACTED]');
    expect(redacted['action']).toBe('approve');
    expect(redacted).not.toEqual(jasmine.objectContaining({ rowVersion: 'AAAAAAAAAAE=' }));
  });
});
