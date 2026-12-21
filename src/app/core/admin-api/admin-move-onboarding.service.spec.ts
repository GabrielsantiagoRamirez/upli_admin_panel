import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MoveAdminOnboardingReviewRequest } from './admin-move-onboarding.models';
import { AdminMoveOnboardingService } from './admin-move-onboarding.service';

describe('AdminMoveOnboardingService', () => {
  const driverId = 25;
  const approve: MoveAdminOnboardingReviewRequest = {
    action: 'approve',
    rowVersion: 'AAAAAAAAAAE=',
  };
  let service: AdminMoveOnboardingService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AdminMoveOnboardingService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('consulta el GET canónico de onboarding', () => {
    service.getOnboarding(driverId).subscribe();
    const request = http.expectOne(req =>
      req.url.endsWith('/api/v1/admin/move/drivers/25/onboarding')
    );
    expect(request.request.method).toBe('GET');
    request.flush({ status: true, value: { driverId, status: 'PendingReview' } });
  });

  it('usa exactamente los cinco POST de review y nunca Idempotency-Key', () => {
    const cases: Array<{
      call: () => void;
      suffix: string;
    }> = [
      { call: () => service.reviewIdentity(driverId, approve).subscribe(), suffix: 'identity/review' },
      { call: () => service.reviewLicense(driverId, 8, approve).subscribe(), suffix: 'licenses/8/review' },
      { call: () => service.reviewDocument(driverId, 31, approve).subscribe(), suffix: 'documents/31/review' },
      { call: () => service.reviewVehicle(driverId, 15, approve).subscribe(), suffix: 'vehicles/15/review' },
      { call: () => service.reviewProfile(driverId, approve).subscribe(), suffix: 'profile/review' },
    ];

    for (const item of cases) {
      item.call();
      const request = http.expectOne(req =>
        req.url.endsWith(`/api/v1/admin/move/drivers/25/onboarding/${item.suffix}`)
      );
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual(approve);
      expect(request.request.headers.has('Idempotency-Key')).toBeFalse();
      request.flush({ status: true, value: { driverId, status: 'PendingReview' } });
    }
  });

  it('rechaza ID, rowVersion y request-correction inválidos antes de enviar', () => {
    expect(() => service.getOnboarding(-1)).toThrowError(RangeError);
    expect(() =>
      service.reviewLicense(driverId, 0, approve)
    ).toThrowError(RangeError);
    expect(() =>
      service.reviewIdentity(driverId, { action: 'approve', rowVersion: 'no-base64' })
    ).toThrowError(TypeError);
    expect(() =>
      service.reviewVehicle(driverId, 15, {
        action: 'request-correction',
        reason: 'Corregir',
        correctionFields: [],
        rowVersion: 'AAAAAAAAAAE=',
      })
    ).toThrowError(TypeError);
    expect(() =>
      service.reviewIdentity(driverId, {
        action: 'suspend',
        reason: 'No permitida',
        rowVersion: 'AAAAAAAAAAE=',
      })
    ).toThrowError(TypeError);
  });
});
