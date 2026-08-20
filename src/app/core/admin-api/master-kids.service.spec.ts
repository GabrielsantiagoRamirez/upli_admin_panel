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

  it('consulta polling Kids por endpoint canónico, ID codificado y cursor', () => {
    service.paymentSessionEvents('payment/session', 12, 100).subscribe();
    const request = http.expectOne(r =>
      r.url.endsWith('/api/kids/payments/payment%2Fsession/events/poll')
    );
    expect(request.request.params.get('cursor')).toBe('12');
    expect(request.request.params.get('take')).toBe('100');
    request.flush({ status: true, value: { nextCursor: 12, hasMore: false, items: [] } });
  });

  it('incluye categoría y paginación en business candidates', () => {
    service.businessCandidates(12, 'cine', 'Bogotá', 7, 3, 20).subscribe();
    const request = http.expectOne(r => r.url.endsWith('/api/kids/12/business-candidates'));
    expect(request.request.params.get('query')).toBe('cine');
    expect(request.request.params.get('city')).toBe('Bogotá');
    expect(request.request.params.get('categoryId')).toBe('7');
    expect(request.request.params.get('page')).toBe('3');
    expect(request.request.params.get('pageSize')).toBe('20');
    request.flush({ status: true, value: { page: 3, pageSize: 20, total: 0, totalPages: 0, items: [] } });
  });

  it('usa contratos documentados de tarjeta y NFC', () => {
    service.cardStatus(12).subscribe();
    const status = http.expectOne(r => r.url.endsWith('/api/kids/12/card/status'));
    expect(status.request.method).toBe('GET');
    status.flush({ status: true, value: { status: 'Active' } });

    service.disableCard(12).subscribe();
    const disableCard = http.expectOne(r => r.url.endsWith('/api/kids/12/card/disable'));
    expect(disableCard.request.method).toBe('POST');
    disableCard.flush({ status: true, value: {} });

    service.blockPhysicalNfc(12, 'card/34').subscribe();
    const blockNfc = http.expectOne(r => r.url.endsWith('/api/guardians/children/12/nfc/physical/card%2F34/block'));
    expect(blockNfc.request.method).toBe('POST');
    blockNfc.flush({ status: true });

    service.enableNfc(12, 34).subscribe();
    const enableNfc = http.expectOne(r => r.url.endsWith('/api/v1/master/kids/12/nfc/34/enable'));
    expect(enableNfc.request.method).toBe('POST');
    enableNfc.flush({ status: true });
  });
});
