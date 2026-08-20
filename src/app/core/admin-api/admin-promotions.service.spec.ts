import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminPromotionsService } from './admin-promotions.service';

describe('AdminPromotionsService', () => {
  let service: AdminPromotionsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AdminPromotionsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista promociones del negocio', () => {
    service.list(7).subscribe();
    const req = http.expectOne(r => r.url.endsWith('/api/businesses/7/promotions'));
    expect(req.request.method).toBe('GET');
    req.flush({ status: true, value: [] });
  });

  it('crea promocion con payload v2', () => {
    service.create(7, {
      title: 'Promo',
      promotionType: 'standard',
      startsAt: '2026-08-01T09:00:00.000Z',
      endsAt: '2026-08-31T22:00:00.000Z',
      hasCashback: true,
      cashbackType: 'percentage',
      cashbackValue: 5,
      pointsEnabled: true,
      pointsAward: 120,
      paymentMethods: ['CIERVO_PAY'],
    }).subscribe();
    const req = http.expectOne(r => r.url.endsWith('/api/businesses/7/promotions'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body.hasCashback).toBeTrue();
    expect(req.request.body.pointsAward).toBe(120);
    req.flush({ status: true, value: { id: 1 } });
  });

  it('activa, pausa y programa', () => {
    service.activate(7, 3).subscribe();
    http.expectOne(r => r.url.endsWith('/api/businesses/7/promotions/3/activate')).flush({ status: true, value: {} });

    service.pause(7, 3).subscribe();
    http.expectOne(r => r.url.endsWith('/api/businesses/7/promotions/3/pause')).flush({ status: true, value: {} });

    service.schedule(7, 3, { inicio: '2026-08-01T09:00:00.000Z', fin: '2026-08-10T22:00:00.000Z' }).subscribe();
    const schedule = http.expectOne(r => r.url.endsWith('/api/businesses/7/promotions/3/schedule'));
    expect(schedule.request.body).toEqual({
      inicio: '2026-08-01T09:00:00.000Z',
      fin: '2026-08-10T22:00:00.000Z',
    });
    schedule.flush({ status: true, value: {} });
  });

  it('consulta dashboard y statistics', () => {
    service.dashboard(7).subscribe();
    const dash = http.expectOne(r => r.url.endsWith('/api/businesses/7/marketplace/dashboard'));
    expect(dash.request.method).toBe('GET');
    dash.flush({ status: true, value: { ventas: 10, escaneosQr: 2 } });

    service.statistics(7).subscribe();
    const stats = http.expectOne(r => r.url.endsWith('/api/businesses/7/marketplace/statistics'));
    expect(stats.request.method).toBe('GET');
    stats.flush({ status: true, value: { horariosPico: [{ hour: 20, visits: 4 }] } });
  });

  it('sube imagen con field image', () => {
    const file = new File(['x'], 'promo.jpg', { type: 'image/jpeg' });
    service.uploadImage(7, 3, file).subscribe();
    const req = http.expectOne(r => r.url.endsWith('/api/businesses/7/promotions/3/images'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body instanceof FormData).toBeTrue();
    req.flush({ status: true, value: { imagenes: 1, maximo: 5 } });
  });
});
