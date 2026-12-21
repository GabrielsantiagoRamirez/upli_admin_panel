import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MoveDriverOnboardingStatusDto } from './admin-move-onboarding.models';
import { MoveOnboardingStore } from './move-onboarding.store';

describe('MoveOnboardingStore', () => {
  const initialStatus: MoveDriverOnboardingStatusDto = {
    driverId: 25,
    status: 'PendingReview',
    percentage: 100,
    canSubmit: false,
    canGoOnline: false,
    currentLicenseId: 8,
    vehicleId: 15,
    profileRowVersion: 'AAAAAAAAAAE=',
    identityRowVersion: 'AAAAAAAAAAI=',
    licenseRowVersion: 'AAAAAAAAAAM=',
    vehicleRowVersion: 'AAAAAAAAAAQ=',
    vehicleDocuments: [{ id: 31, type: 1, status: 1, rowVersion: 'AAAAAAAAAAU=' }],
  };
  const profile = {
    id: 25,
    publicId: 'MOVE-DEMO',
    userId: 70,
    countryCode: 'CO',
    status: 1,
    statusName: 'PendingReview',
    ratingAvg: 0,
    ratingCount: 0,
    tripsCompleted: 0,
    isOnline: false,
    isKidsEligible: false,
  };
  let store: MoveOnboardingStore;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    store = TestBed.inject(MoveOnboardingStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function loadDetail(status = initialStatus): void {
    store.loadDetail(25);
    http.expectOne(req => req.url.endsWith('/api/v1/admin/move/drivers/25')).flush({
      status: true,
      value: profile,
    });
    http.expectOne(req => req.url.endsWith('/api/v1/admin/move/drivers/25/onboarding')).flush({
      status: true,
      value: status,
    });
  }

  it('mantiene lista y detalle en estados separados', () => {
    loadDetail();
    store.loadList({ page: 1, pageSize: 30 });
    http.expectOne(req => req.url.endsWith('/api/v1/admin/move/drivers')).flush({
      status: true,
      value: { items: [], page: 1, pageSize: 30, total: 0, totalPages: 0 },
    });

    expect(store.drivers()).toEqual([]);
    expect(store.profile()?.id).toBe(25);
    expect(store.onboarding()?.driverId).toBe(25);
  });

  it('toma rowVersion de memoria y reemplaza el status con la respuesta', () => {
    loadDetail();
    store.reviewIdentity({ action: 'approve' });

    const review = http.expectOne(req =>
      req.url.endsWith('/api/v1/admin/move/drivers/25/onboarding/identity/review')
    );
    expect(review.request.body).toEqual({
      action: 'approve',
      rowVersion: 'AAAAAAAAAAI=',
    });
    const updated = {
      ...initialStatus,
      status: 'Approved',
      identityRowVersion: 'AAAAAAAAAAY=',
    };
    review.flush({ status: true, value: updated });

    expect(store.onboarding()).toEqual(updated);
  });

  it('usa la rowVersion propia de licencia, documento, vehículo y perfil', () => {
    loadDetail();

    store.reviewLicense({ action: 'approve' });
    const license = http.expectOne(req => req.url.endsWith('/licenses/8/review'));
    expect(license.request.body.rowVersion).toBe('AAAAAAAAAAM=');
    license.flush({ status: true, value: initialStatus });

    store.reviewDocument(31, { action: 'approve' });
    const document = http.expectOne(req => req.url.endsWith('/documents/31/review'));
    expect(document.request.body.rowVersion).toBe('AAAAAAAAAAU=');
    document.flush({ status: true, value: initialStatus });

    store.reviewVehicle({ action: 'approve' });
    const vehicle = http.expectOne(req => req.url.endsWith('/vehicles/15/review'));
    expect(vehicle.request.body.rowVersion).toBe('AAAAAAAAAAQ=');
    vehicle.flush({ status: true, value: initialStatus });

    store.reviewProfile({ action: 'approve' });
    const profileReview = http.expectOne(req => req.url.endsWith('/profile/review'));
    expect(profileReview.request.body.rowVersion).toBe('AAAAAAAAAAE=');
    profileReview.flush({ status: true, value: initialStatus });
  });

  it('descarta status stale y recarga perfil más onboarding ante 409', () => {
    loadDetail();
    store.reviewProfile({ action: 'approve' });
    http
      .expectOne(req => req.url.endsWith('/api/v1/admin/move/drivers/25/onboarding/profile/review'))
      .flush({ title: 'Conflict' }, { status: 409, statusText: 'Conflict' });

    expect(store.onboarding()).toBeNull();
    const profileReload = http.expectOne(req => req.url.endsWith('/api/v1/admin/move/drivers/25'));
    const onboardingReload = http.expectOne(req =>
      req.url.endsWith('/api/v1/admin/move/drivers/25/onboarding')
    );
    profileReload.flush({ status: true, value: profile });
    onboardingReload.flush({ status: true, value: initialStatus });

    expect(store.conflict()).toBeTrue();
    expect(store.profile()?.id).toBe(25);
    expect(store.onboarding()?.profileRowVersion).toBe('AAAAAAAAAAE=');
  });

  it('no envía review si falta la rowVersion vigente', () => {
    loadDetail({ ...initialStatus, identityRowVersion: null });
    expect(() => store.reviewIdentity({ action: 'approve' })).toThrowError(/identityRowVersion/);
  });

  it('usa onboarding embebido válido si el endpoint canónico no está disponible', () => {
    store.loadDetail(25);
    http.expectOne(req => req.url.endsWith('/api/v1/admin/move/drivers/25')).flush({
      status: true,
      value: { ...profile, onboarding: initialStatus },
    });
    http.expectOne(req => req.url.endsWith('/api/v1/admin/move/drivers/25/onboarding'))
      .flush({}, { status: 404, statusText: 'Not Found' });

    expect(store.profile()?.id).toBe(25);
    expect(store.onboarding()).toEqual(initialStatus);
    expect(store.detailError()).toBeNull();
  });
});
