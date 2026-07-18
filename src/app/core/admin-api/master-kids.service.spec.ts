import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MasterKidsService } from './master-kids.service';

describe('MasterKidsService', () => {
  let service: MasterKidsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(MasterKidsService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('usa las rutas Master estrictas para dispositivos', () => {
    service.approveDevice(12, 34).subscribe();
    const request = http.expectOne(r => r.url.endsWith('/api/v1/master/kids/12/devices/34/approve'));
    expect(request.request.method).toBe('POST');
    request.flush({ status: true, value: {} });
  });

  it('envía scheduleJson sin convertirlo a objeto', () => {
    const body = { timezone: 'America/Bogota', scheduleJson: '{"windows":[]}', isActive: true };
    service.saveSchedule(12, body).subscribe();
    const request = http.expectOne(r => r.url.endsWith('/api/kids/12/rules/schedules'));
    expect(request.request.body.scheduleJson).toBe('{"windows":[]}');
    request.flush({ status: true, value: body });
  });

  it('envía idempotencia en body al ejecutar', () => {
    service.executePayment({ token: 'secret', pin: '123456', idempotencyKey: 'execute-intent-1' }).subscribe();
    const request = http.expectOne(r => r.url.endsWith('/api/v1/payment/execute'));
    expect(request.request.body.idempotencyKey).toBe('execute-intent-1');
    expect(request.request.headers.has('Idempotency-Key')).toBeFalse();
    request.flush({ status: true });
  });

  it('solicita auditoría como Blob CSV', () => {
    service.exportAudit(12).subscribe();
    const request = http.expectOne(r => r.url.endsWith('/api/v1/audit/export') && r.params.get('kidId') === '12');
    expect(request.request.responseType).toBe('blob');
    expect(request.request.headers.get('Accept')).toBe('text/csv');
    request.flush(new Blob(['id,kidId']));
  });

  it('consulta payment session por public ID codificado y cursor', () => {
    service.paymentSessionEvents('public/session', 12, 100).subscribe();
    const request = http.expectOne(r =>
      r.url.endsWith('/api/v1/kids/payment-sessions/public%2Fsession/events/poll')
    );
    expect(request.request.params.get('cursor')).toBe('12');
    expect(request.request.params.get('take')).toBe('100');
    request.flush({ status: true, value: { nextCursor: 12, hasMore: false, items: [] } });
  });
});
