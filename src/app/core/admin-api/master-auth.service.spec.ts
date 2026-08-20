import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { UserService } from '../../services/user.service';
import { MasterAuthService } from './master-auth.service';

describe('MasterAuthService', () => {
  let service: MasterAuthService;
  let users: UserService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(MasterAuthService);
    users = TestBed.inject(UserService);
    http = TestBed.inject(HttpTestingController);
    users.setCustomer({ roleId: 1, accessToken: 'access', refreshToken: 'refresh' });
  });

  afterEach(() => {
    http.verify();
    users.deleteCustomer();
  });

  it('revoca el refresh en backend y limpia la sesión', () => {
    service.logout().subscribe();
    const request = http.expectOne(req => req.url.endsWith('/api/auth/logout'));
    expect(request.request.body).toEqual({ refreshToken: 'refresh' });
    request.flush({ status: true });
    expect(users.getCustomerAccessToken()).toBeNull();
    expect(users.getCustomerRefreshToken()).toBeNull();
  });

  it('limpia la sesión incluso si backend falla', () => {
    service.logout().subscribe({ error: () => undefined });
    http.expectOne(req => req.url.endsWith('/api/auth/logout'))
      .flush({}, { status: 500, statusText: 'Server Error' });
    expect(users.getCustomerAccessToken()).toBeNull();
  });
});
