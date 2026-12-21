import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminDashboardService } from './admin-dashboard.service';

describe('AdminDashboardService Enterprise', () => {
  let service: AdminDashboardService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [AdminDashboardService],
    });
    service = TestBed.inject(AdminDashboardService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('consulta dashboard Enterprise paginado', () => {
    service.getEnterpriseDashboard(2, 25).subscribe();
    const request = http.expectOne(req => req.url.endsWith('/api/v1/admin/dashboard'));
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('25');
    request.flush({ status: true, value: { generatedAt: '', modules: [], outbox: {}, audit: { items: [] } } });
  });

  it('mantiene disponible el resumen legacy', () => {
    service.getSuperAdminSummary().subscribe();
    const request = http.expectOne(req => req.url.endsWith('/api/admin/dashboard/summary'));
    expect(request.request.method).toBe('GET');
    request.flush({ status: true, value: {} });
  });
});
