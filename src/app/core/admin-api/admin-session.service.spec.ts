import { ADMIN_INACTIVITY_LIMIT_MS, AdminSessionService } from './admin-session.service';

describe('AdminSessionService roles Business', () => {
  let service: AdminSessionService;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    service = new AdminSessionService();
  });

  afterEach(() => service.clearSession());

  it('no infiere ownership solo por roleId Business', () => {
    service.setSession({
      accessToken: 'token',
      roleId: 2,
      accountKind: 'BusinessUser',
      businessId: 7,
    });
    expect(service.isBusinessOwner()).toBeFalse();
  });

  it('reconoce Owner mediante relación Business explícita', () => {
    service.setSession({
      accessToken: 'token',
      roleId: 2,
      accountKind: 'BusinessUser',
      businessRoleId: 1,
      businessId: 7,
    });
    expect(service.isBusinessOwner()).toBeTrue();
  });

  it('mantiene Staff separado de Owner', () => {
    service.setSession({
      accessToken: 'token',
      roleId: 2,
      accountKind: 'BusinessStaff',
      businessRoleId: 2,
      businessId: 7,
    });
    expect(service.isBusinessStaff()).toBeTrue();
    expect(service.isBusinessOwner()).toBeFalse();
  });

  it('persiste refresh token en localStorage para sobrevivir recargas mobile', () => {
    service.setSession({
      accessToken: 'access',
      refreshToken: 'refresh-abc',
      accountKind: 'BusinessOwner',
      businessRoleId: 1,
      businessId: 15,
    });
    expect(localStorage.getItem('ciervo_admin_refresh_token')).toBe('refresh-abc');
    expect(sessionStorage.getItem('ciervo_admin_refresh_token')).toBeNull();
    expect(service.getRefreshToken()).toBe('refresh-abc');
  });

  it('migra refresh token legacy de sessionStorage a localStorage', () => {
    sessionStorage.setItem('ciervo_admin_refresh_token', 'legacy-refresh');
    expect(service.getRefreshToken()).toBe('legacy-refresh');
    expect(localStorage.getItem('ciervo_admin_refresh_token')).toBe('legacy-refresh');
    expect(sessionStorage.getItem('ciervo_admin_refresh_token')).toBeNull();
  });

  it('no marca inactividad dentro de 30 minutos', () => {
    service.setSession({
      accessToken: 'access',
      refreshToken: 'refresh-abc',
      accountKind: 'BusinessOwner',
      businessRoleId: 1,
    });
    expect(service.isInactive()).toBeFalse();
    expect(service.isAuthenticated()).toBeTrue();
  });

  it('marca inactividad tras 30 minutos sin uso', () => {
    service.setSession({
      accessToken: 'access',
      refreshToken: 'refresh-abc',
      accountKind: 'BusinessOwner',
      businessRoleId: 1,
    });
    localStorage.setItem('ciervo_admin_last_activity', String(Date.now() - ADMIN_INACTIVITY_LIMIT_MS - 1000));
    expect(service.isInactive()).toBeTrue();
    expect(service.isAuthenticated()).toBeFalse();
  });
});
