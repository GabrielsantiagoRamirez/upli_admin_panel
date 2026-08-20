import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LoginService } from './login.service';

describe('LoginService cliente', () => {
  let service: LoginService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(LoginService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('usa el login Client moderno que puede entregar refresh token', () => {
    service.clientLogin({ user: 'master@test', password: 'secret' }).subscribe();

    const request = http.expectOne(req => req.url.endsWith('/api/auth/user/login'));
    expect(request.request.body).toEqual({
      user: 'master@test',
      email: 'master@test',
      password: 'secret',
    });
    request.flush({
      status: true,
      value: { roleId: 1, accountKind: 'Client', accessToken: 'access', refreshToken: 'refresh' },
    });
  });

  it('mantiene compatibilidad con ClientLogin solo si la ruta moderna no existe', () => {
    service.clientLogin({ user: 'legacy', password: 'secret' }).subscribe();

    http.expectOne(req => req.url.endsWith('/api/auth/user/login'))
      .flush(null, { status: 404, statusText: 'Not Found' });
    const legacy = http.expectOne(req => req.url.endsWith('/api/Login/ClientLogin'));
    expect(legacy.request.body).toEqual({ user: 'legacy', password: 'secret' });
    legacy.flush({
      status: true,
      value: { id: 4, name: 'Legacy', role: 1, authToken: 'access-only' },
    });
  });

  it('no usa fallback ante credenciales inválidas', () => {
    let errorStatus = 0;
    service.clientLogin({ user: 'master@test', password: 'bad' }).subscribe({
      error: error => errorStatus = error.status,
    });

    http.expectOne(req => req.url.endsWith('/api/auth/user/login'))
      .flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(errorStatus).toBe(401);
    expect(http.match(req => req.url.endsWith('/api/Login/ClientLogin')).length).toBe(0);
  });
});
