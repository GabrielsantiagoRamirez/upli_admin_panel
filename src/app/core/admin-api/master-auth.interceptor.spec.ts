import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AdminSessionService } from './admin-session.service';
import { adminAuthInterceptor } from './admin-auth.interceptor';
import { masterAuthInterceptor } from './master-auth.interceptor';
import { UserService } from '../../services/user.service';

describe('masterAuthInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let users: UserService;
  let adminSession: AdminSessionService;
  let router: { url: string; navigate: jasmine.Spy };

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    router = {
      url: '/master/dashboard',
      navigate: jasmine.createSpy('navigate').and.resolveTo(true),
    };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([adminAuthInterceptor, masterAuthInterceptor])),
        provideHttpClientTesting(),
        { provide: Router, useValue: router },
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
    users = TestBed.inject(UserService);
    adminSession = TestBed.inject(AdminSessionService);
  });

  afterEach(() => {
    controller.verify();
    users.deleteCustomer();
    adminSession.clearSession();
    localStorage.clear();
    sessionStorage.clear();
  });

  function setMaster(accessToken = 'master-old', refreshToken = 'master-refresh') {
    users.setCustomer({
      userId: 12,
      fullName: 'Master',
      roleId: 1,
      accessToken,
      refreshToken,
    });
  }

  it('adjunta exclusivamente el token Master dentro de /master', () => {
    adminSession.setSession({ accessToken: 'admin-secret', roleId: 3, accountKind: 'PlatformAdmin' });
    setMaster();

    http.get('/api/v1/master/dashboard').subscribe();
    const request = controller.expectOne('/api/v1/master/dashboard');

    expect(request.request.headers.get('Authorization')).toBe('Bearer master-old');
    expect(request.request.headers.get('Authorization')).not.toContain('admin-secret');
    request.flush({ status: true, value: {} });
  });

  it('renueva una vez ante 401 y reintenta con el token rotado', () => {
    setMaster();
    let result: unknown;
    http.get('/api/v1/master/dashboard').subscribe(value => result = value);

    const first = controller.expectOne('/api/v1/master/dashboard');
    expect(first.request.headers.get('Authorization')).toBe('Bearer master-old');
    first.flush(null, { status: 401, statusText: 'Unauthorized' });

    const refresh = controller.expectOne(req => req.url.endsWith('/api/auth/refresh-token'));
    expect(refresh.request.method).toBe('POST');
    expect(refresh.request.body).toEqual({ refreshToken: 'master-refresh' });
    expect(refresh.request.headers.has('Authorization')).toBeFalse();
    refresh.flush({
      status: true,
      value: { accessToken: 'master-new', refreshToken: 'master-refresh-2' },
    });

    const retried = controller.expectOne('/api/v1/master/dashboard');
    expect(retried.request.headers.get('Authorization')).toBe('Bearer master-new');
    retried.flush({ status: true, value: { ok: true } });

    expect(result).toEqual({ status: true, value: { ok: true } });
    expect(users.getCustomerRefreshToken()).toBe('master-refresh-2');
    expect(controller.match(req => req.url.endsWith('/api/auth/refresh-token')).length).toBe(0);
  });

  it('comparte una sola renovación entre varios 401 concurrentes', () => {
    setMaster();
    const results: unknown[] = [];
    http.get('/api/v1/master/one').subscribe(value => results.push(value));
    http.get('/api/v1/master/two').subscribe(value => results.push(value));

    controller.expectOne('/api/v1/master/one')
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    controller.expectOne('/api/v1/master/two')
      .flush(null, { status: 401, statusText: 'Unauthorized' });

    const refreshes = controller.match(req => req.url.endsWith('/api/auth/refresh-token'));
    expect(refreshes.length).toBe(1);
    refreshes[0].flush({
      status: true,
      value: { accessToken: 'master-new', refreshToken: 'master-refresh-2' },
    });

    const retries = controller.match(req =>
      req.url === '/api/v1/master/one' || req.url === '/api/v1/master/two'
    );
    expect(retries.length).toBe(2);
    retries.forEach(request => {
      expect(request.request.headers.get('Authorization')).toBe('Bearer master-new');
      request.flush({ status: true });
    });
    expect(results.length).toBe(2);
  });

  it('no hace una segunda renovación si el reintento también devuelve 401', () => {
    setMaster();
    let receivedError: unknown;
    http.get('/api/v1/master/dashboard').subscribe({
      error: error => receivedError = error,
    });

    controller.expectOne('/api/v1/master/dashboard')
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    controller.expectOne(req => req.url.endsWith('/api/auth/refresh-token')).flush({
      status: true,
      value: { accessToken: 'master-new', refreshToken: 'master-refresh-2' },
    });
    controller.expectOne('/api/v1/master/dashboard')
      .flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(receivedError).toBeTruthy();
    expect(controller.match(req => req.url.endsWith('/api/auth/refresh-token')).length).toBe(0);
    expect(users.getCustomerRefreshToken()).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(
      ['/master/login'],
      { queryParams: { returnUrl: '/master/dashboard' } }
    );
  });

  it('cierra sesión si falla el refresh', () => {
    setMaster();
    http.get('/api/v1/master/dashboard').subscribe({ error: () => undefined });

    controller.expectOne('/api/v1/master/dashboard')
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    controller.expectOne(req => req.url.endsWith('/api/auth/refresh-token'))
      .flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(users.getCustomerAccessToken()).toBeNull();
    expect(users.getCustomerRefreshToken()).toBeNull();
    expect(localStorage.getItem('ciervo_master_profile')).toBeNull();
    expect(router.navigate).toHaveBeenCalled();
  });

  it('cierra sesión directamente ante 401 legacy sin refresh', () => {
    setMaster('legacy-access', '');
    http.get('/api/v1/master/dashboard').subscribe({ error: () => undefined });

    controller.expectOne('/api/v1/master/dashboard')
      .flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(controller.match(req => req.url.endsWith('/api/auth/refresh-token')).length).toBe(0);
    expect(users.getCustomerAccessToken()).toBeNull();
    expect(router.navigate).toHaveBeenCalled();
  });
});
