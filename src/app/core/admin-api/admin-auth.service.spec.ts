import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AdminAuthService } from './admin-auth.service';
import { AdminSessionService } from './admin-session.service';

describe('AdminAuthService login unificado', () => {
  let service: AdminAuthService;
  let session: AdminSessionService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AdminAuthService);
    session = TestBed.inject(AdminSessionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    session.clearSession();
  });

  it('acepta Owner desde el mismo formulario', () => {
    service.login({ email: 'owner@ciervo.test', password: 'secret' }).subscribe();

    const request = http.expectOne(req => req.url.endsWith('/api/auth/login'));
    expect(request.request.body).toEqual({
      email: 'owner@ciervo.test',
      user: 'owner@ciervo.test',
      password: 'secret',
    });
    request.flush({
      status: true,
      value: { accessToken: 'owner-token', accountKind: 'BusinessOwner', businessRoleId: 1, businessId: 7 },
    });

    expect(session.isBusinessOwner()).toBeTrue();
  });

  it('acepta Staff mediante fallback transparente', () => {
    service.login({ email: 'staff@ciervo.test', password: 'secret' }).subscribe();
    http.expectOne(req => req.url.endsWith('/api/auth/login')).flush(null, { status: 404, statusText: 'Not Found' });
    http.expectOne(req => req.url.endsWith('/api/auth/business/login')).flush(null, { status: 404, statusText: 'Not Found' });
    const request = http.expectOne(req => req.url.endsWith('/api/auth/staff/login'));
    request.flush({
      status: true,
      value: { accessToken: 'staff-token', accountKind: 'BusinessStaff', businessRoleId: 2, businessId: 7 },
    });

    expect(session.isBusinessStaff()).toBeTrue();
  });

  it('acepta SuperAdmin mediante fallback transparente', () => {
    service.login({ email: 'admin@ciervo.test', password: 'secret' }).subscribe();
    http.expectOne(req => req.url.endsWith('/api/auth/login')).flush(null, { status: 404, statusText: 'Not Found' });
    http.expectOne(req => req.url.endsWith('/api/auth/business/login')).flush(null, { status: 404, statusText: 'Not Found' });
    http.expectOne(req => req.url.endsWith('/api/auth/staff/login')).flush(null, { status: 404, statusText: 'Not Found' });
    const request = http.expectOne(req => req.url.endsWith('/api/auth/admin/login'));
    request.flush({
      status: true,
      value: { accessToken: 'admin-token', accountKind: 'PlatformAdmin', roleId: 3 },
    });

    expect(session.isSuperAdmin()).toBeTrue();
  });
});
