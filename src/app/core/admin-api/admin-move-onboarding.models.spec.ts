import {
  MoveAdminOnboardingReviewRequest,
  MoveDriverOnboardingStatusDto,
  MoveIdentityOnboardingRequest,
  MoveIdentityVerificationStatus,
  MoveLicenseStatus,
  MoveOnboardingReviewSubject,
  MoveOnboardingStage,
  MoveOperationsOnboardingRequest,
  MovePayoutMethod,
  MoveServiceType,
  MoveVehicleDocumentTypeV2,
  MoveVehicleOnboardingRequest,
  MoveVehiclePhotoType,
  MoveVehiclePhysicalType,
} from './admin-move-onboarding.models';

describe('MOVE onboarding v2 models', () => {
  it('mantiene los valores numéricos auditados', () => {
    expect([
      MoveIdentityVerificationStatus.Pending,
      MoveIdentityVerificationStatus.Verified,
      MoveIdentityVerificationStatus.Rejected,
    ]).toEqual([1, 2, 3]);
    expect([
      MoveLicenseStatus.Pending,
      MoveLicenseStatus.Approved,
      MoveLicenseStatus.Rejected,
      MoveLicenseStatus.Expired,
    ]).toEqual([1, 2, 3, 4]);
    expect(Object.values(MoveOnboardingStage).filter((value) => typeof value === 'number')).toEqual([1, 2, 3]);
    expect(Object.values(MoveVehiclePhysicalType).filter((value) => typeof value === 'number')).toEqual([1, 2, 3, 4, 5]);
    expect(Object.values(MoveVehiclePhotoType).filter((value) => typeof value === 'number')).toEqual([1, 2, 3, 4, 5]);
    expect(Object.values(MoveVehicleDocumentTypeV2).filter((value) => typeof value === 'number')).toEqual([1, 2, 3, 4]);
    expect(Object.values(MoveOnboardingReviewSubject).filter((value) => typeof value === 'number')).toEqual([1, 2, 3, 4, 5, 6]);
    expect(Object.values(MoveServiceType).filter((value) => typeof value === 'number')).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it('acepta fixtures móviles completamente ficticios con el shape exacto', () => {
    const identity: MoveIdentityOnboardingRequest = {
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
    };
    const vehicle: MoveVehicleOnboardingRequest = {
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
        { type: MoveVehicleDocumentTypeV2.Insurance, mediaAssetId: 105, expiresAt: '2027-12-31T23:59:59Z' },
      ],
      photos: [
        { type: MoveVehiclePhotoType.Front, mediaAssetId: 108 },
        { type: MoveVehiclePhotoType.Rear, mediaAssetId: 109 },
        { type: MoveVehiclePhotoType.Left, mediaAssetId: 110 },
        { type: MoveVehiclePhotoType.Right, mediaAssetId: 111 },
        { type: MoveVehiclePhotoType.Interior, mediaAssetId: 112 },
      ],
    };
    const operations: MoveOperationsOnboardingRequest = {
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
      services: [MoveServiceType.Economy, MoveServiceType.Airport],
    };
    expect(identity.documentNumber).toBe('DEMO0001');
    expect(vehicle.photos.length).toBe(5);
    expect(operations.services).toEqual([1, 7]);
  });

  it('modela status administrativo y request de corrección con concurrencia', () => {
    const status: MoveDriverOnboardingStatusDto = {
      driverId: 25,
      status: 'PendingReview',
      percentage: 100,
      canSubmit: false,
      canGoOnline: false,
      profileRowVersion: 'AAAAAAAAAAE=',
    };
    const request: MoveAdminOnboardingReviewRequest = {
      action: 'request-correction',
      reason: 'Documento ficticio ilegible.',
      correctionFields: ['license.frontMediaAssetId'],
      rowVersion: 'AAAAAAAAAAE=',
    };
    expect(status.stages).toBeUndefined();
    expect(request.correctionFields).toEqual(['license.frontMediaAssetId']);
  });
});
