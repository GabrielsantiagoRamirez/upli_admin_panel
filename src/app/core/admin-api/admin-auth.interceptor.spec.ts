import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { adminAuthInterceptor } from './admin-auth.interceptor';
import { AdminSessionService } from './admin-session.service';

describe('Sesión del panel al recargar', () => {
  let http: HttpTestingController;
  let client: HttpClient;
  let session: jasmine.SpyObj<AdminSessionService>;
  beforeEach(() => {
    session = jasmine.createSpyObj('session', ['getToken', 'getRefreshToken', 'isInactive',
      'updateSession', 'touchActivity', 'clearSession']);
    session.getToken.and.returnValue(null);
    session.getRefreshToken.and.returnValue('refresh');
    session.updateSession.and.callFake(() => session.getToken.and.returnValue('fresh'));
    TestBed.configureTestingModule({providers: [
      provideHttpClient(withInterceptors([adminAuthInterceptor])), provideHttpClientTesting(),
      {provide: AdminSessionService, useValue: session},
      {provide: Router, useValue: {url: '/admin/dashboard', navigate: jasmine.createSpy()}},
    ]});
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
  });
  afterEach(() => http.verify());

  it('comparte la renovación y conserva la sesión si fallan los indicadores', () => {
    client.get('/api/v1/admin/dashboard').subscribe({error: err => expect(err.status).toBe(500)});
    client.get('/api/admin/dashboard/summary').subscribe();
    http.expectOne(req => req.url.endsWith('/auth/refresh-token')).flush({value: {accessToken: 'fresh'}});
    http.expectOne('/api/v1/admin/dashboard').flush({}, {status: 500, statusText: 'Error'});
    const summary = http.expectOne('/api/admin/dashboard/summary');
    expect(summary.request.headers.get('Authorization')).toBe('Bearer fresh');
    summary.flush({});
    expect(session.updateSession).toHaveBeenCalledTimes(1);
    expect(session.clearSession).not.toHaveBeenCalled();
  });

  it('cierra la sesión si la renovación es rechazada', () => {
    client.get('/api/v1/admin/dashboard').subscribe({error: err => expect(err.status).toBe(401)});
    http.expectOne(req => req.url.endsWith('/auth/refresh-token')).flush({}, {status: 401, statusText: 'Unauthorized'});
    expect(session.clearSession).toHaveBeenCalledTimes(1);
  });

  it('no confunde un error 503 tras reintentar con una sesión inválida', () => {
    session.getToken.and.returnValue('old');
    const url = '/api/admin/dashboard/summary';
    client.get(url).subscribe({error: err => expect(err.status).toBe(503)});
    http.expectOne(url).flush({}, {status: 401, statusText: 'Unauthorized'});
    http.expectOne(req => req.url.endsWith('/auth/refresh-token')).flush({accessToken: 'fresh'});
    http.expectOne(url).flush({}, {status: 503, statusText: 'Unavailable'});
    expect(session.clearSession).not.toHaveBeenCalled();
  });
});
