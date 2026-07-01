import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { AdminFamilyPaymentsService } from './admin-family-payments.service';

describe('AdminFamilyPaymentsService', () => {
  let service: AdminFamilyPaymentsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [AdminFamilyPaymentsService],
    });
    service = TestBed.inject(AdminFamilyPaymentsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('debe listar tarjetas con filtros', () => {
    service.getCards({ status: 'ACTIVE', last4: '4242' }).subscribe(response => {
      expect(response.status).toBeTrue();
    });
    const req = http.expectOne(r => r.url.includes('/api/admin/family-payments/cards'));
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('status')).toBe('ACTIVE');
    expect(req.request.params.get('last4')).toBe('4242');
    req.flush({ status: true, value: { items: [], totalPages: 1 } });
  });

  it('debe obtener detalle de pago', () => {
    service.getPayment('PAY-123').subscribe();
    const req = http.expectOne(`${environment.apiUrl}/api/admin/family-payments/payments/PAY-123`);
    expect(req.request.method).toBe('GET');
    req.flush({ status: true, value: { paymentId: 'PAY-123' } });
  });

  it('debe consultar audit logs', () => {
    service.getAuditLogs({ page: 1, pageSize: 10 }).subscribe();
    const req = http.expectOne(r => r.url.includes('/api/admin/family-payments/audit-logs'));
    expect(req.request.params.get('page')).toBe('1');
    req.flush({ status: true, value: { items: [] } });
  });
});
