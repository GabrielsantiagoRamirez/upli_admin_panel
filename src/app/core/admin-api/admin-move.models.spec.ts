import {
  LegacyMoveVehicleCategory,
  MoveAdminDriverReviewRequest,
  MoveAdminItemReviewRequest,
  MoveDriverProfileDto,
  MoveDriverStatus,
  MoveDriverKidsEligibilityRequest,
  MoveVehicleCategory,
  MoveVehicleCategoryV2,
} from './admin-move.models';

describe('admin MOVE shared contracts', () => {
  it('conserva los valores exactos del perfil, incluido Draft=0', () => {
    expect(MoveDriverStatus.Draft).toBe(0);
    expect(MoveDriverStatus.PendingReview).toBe(1);
    expect(MoveDriverStatus.Approved).toBe(2);
    expect(MoveDriverStatus.Rejected).toBe(3);
    expect(MoveDriverStatus.Suspended).toBe(4);
    expect(MoveDriverStatus.Blocked).toBe(5);
  });

  it('separa categoría canónica de la categoría legacy incompatible', () => {
    expect([
      MoveVehicleCategoryV2.Economy,
      MoveVehicleCategoryV2.Standard,
      MoveVehicleCategoryV2.Premium,
      MoveVehicleCategoryV2.Corporate,
    ]).toEqual([1, 2, 3, 4]);
    expect(LegacyMoveVehicleCategory.Economy).toBe(2);
    expect(LegacyMoveVehicleCategory.Premium).toBe(5);
    expect(MoveVehicleCategory.Moto).toBe(1);
  });

  it('modela rowVersion en requests legacy sin hacerlo obligatorio para perfiles legacy', () => {
    const driverReview: MoveAdminDriverReviewRequest = {
      action: 'suspend',
      reason: 'Revisión ficticia.',
      rowVersion: 'AAAAAAAAAAE=',
    };
    const itemReview: MoveAdminItemReviewRequest = {
      action: 'approve',
      notes: null,
      rowVersion: 'AAAAAAAAAAE=',
    };
    const kids: MoveDriverKidsEligibilityRequest = {
      isKidsEligible: true,
      reason: 'Verificación ficticia.',
    };
    expect(driverReview.rowVersion).toBe('AAAAAAAAAAE=');
    expect(itemReview.rowVersion).toBe('AAAAAAAAAAE=');
    expect(kids.isKidsEligible).toBeTrue();
  });

  it('tolera onboarding y arrays legacy omitidos en el perfil enriquecido', () => {
    const profile: MoveDriverProfileDto = {
      id: 25,
      publicId: 'driver-demo-25',
      userId: 125,
      countryCode: 'CO',
      status: MoveDriverStatus.Draft,
      statusName: 'Draft',
      ratingAvg: 0,
      ratingCount: 0,
      tripsCompleted: 0,
      isOnline: false,
      isKidsEligible: false,
    };
    expect(profile.onboarding).toBeUndefined();
    expect(profile.vehicles).toBeUndefined();
    expect(profile.documents).toBeUndefined();
  });
});
