import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminKidsQrService } from './admin-kids-qr.service';

describe('AdminKidsQrService', () => {
  let service: AdminKidsQrService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [AdminKidsQrService],
    });
    service = TestBed.inject(AdminKidsQrService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('envía take normalizado al listar sesiones', () => {
    service.getSessions(900).subscribe();
    const request = http.expectOne(req => req.url.endsWith('/api/admin/kids-qr/sessions'));
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('take')).toBe('500');
    request.flush({ status: true, value: [] });
  });

  it('lista aprobaciones y métricas', () => {
    service.getApprovals(25).subscribe();
    const approvals = http.expectOne(req => req.url.endsWith('/api/admin/kids-qr/approvals'));
    expect(approvals.request.params.get('take')).toBe('25');
    approvals.flush({ status: true, value: [] });

    service.getMetrics().subscribe();
    const metrics = http.expectOne(req => req.url.endsWith('/api/admin/kids-qr/metrics'));
    expect(metrics.request.method).toBe('GET');
    metrics.flush({ status: true, value: { approved: 0, rejected: 0, pending: 0, failed: 0 } });
  });

  it('codifica el id público al expirar', () => {
    service.expireSession('session/con espacio').subscribe();
    const request = http.expectOne(req => req.url.endsWith('/api/admin/kids-qr/sessions/session%2Fcon%20espacio/expire'));
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});
    request.flush({ status: true });
  });
});
