import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminMoveService } from './admin-move.service';

describe('AdminMoveService', () => {
  let service: AdminMoveService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AdminMoveService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('consulta la lista legacy-compatible con sus filtros exactos', () => {
    service.getDrivers({ status: 'PendingReview', countryCode: 'CO', city: 'Bogotá', page: 2, pageSize: 30 }).subscribe();
    const request = http.expectOne(req => req.url.endsWith('/api/v1/admin/move/drivers'));
    expect(request.request.method).toBe('GET');
    expect(request.request.params.keys().sort()).toEqual(['city', 'countryCode', 'page', 'pageSize', 'status']);
    expect(request.request.params.get('status')).toBe('PendingReview');
    expect(request.request.params.get('countryCode')).toBe('CO');
    expect(request.request.params.get('city')).toBe('Bogotá');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('30');
    request.flush({ status: true, value: { items: [], page: 2, pageSize: 30, total: 0, totalPages: 0 } });
  });

  it('usa las rutas exactas de detalle, review y Kids', () => {
    service.getDriverById(25).subscribe();
    const detail = http.expectOne(req => req.url.endsWith('/api/v1/admin/move/drivers/25'));
    expect(detail.request.method).toBe('GET');
    detail.flush({ status: true, value: {} });

    service.reviewDriver(25, { action: 'approve', rowVersion: 'AAAAAAAAAAE=' }).subscribe();
    const review = http.expectOne(req => req.url.endsWith('/api/v1/admin/move/drivers/25/review'));
    expect(review.request.method).toBe('POST');
    expect(review.request.body).toEqual({ action: 'approve', rowVersion: 'AAAAAAAAAAE=' });
    review.flush({ status: true, value: {} });

    service.setKidsEligibility(25, { isKidsEligible: true, reason: 'Verificado' }).subscribe();
    const kids = http.expectOne(req => req.url.endsWith('/api/v1/admin/move/drivers/25/kids-eligibility'));
    expect(kids.request.method).toBe('POST');
    expect(kids.request.body).toEqual({ isKidsEligible: true, reason: 'Verificado' });
    kids.flush({ status: true, value: {} });
  });

  it('distingue documento legacy y vehículo compatible', () => {
    service.reviewLegacyDocument(31, { action: 'approve' }).subscribe();
    const document = http.expectOne(req =>
      req.url.endsWith('/api/v1/admin/move/drivers/documents/31/review')
    );
    expect(document.request.method).toBe('POST');
    document.flush({ status: true, value: {} });

    service.reviewVehicle(15, { action: 'reject', notes: 'No coincide' }).subscribe();
    const vehicle = http.expectOne(req =>
      req.url.endsWith('/api/v1/admin/move/drivers/vehicles/15/review')
    );
    expect(vehicle.request.method).toBe('POST');
    vehicle.flush({ status: true, value: {} });
  });

  it('valida IDs y requests antes de crear una petición HTTP', () => {
    expect(() => service.getDriverById(0)).toThrowError(RangeError);
    expect(() => service.reviewDriver(25, { action: 'reject' })).toThrowError(TypeError);
    expect(() =>
      service.reviewLegacyDocument(31, { action: 'approve', rowVersion: 'stale' })
    ).toThrowError(TypeError);
  });
});
