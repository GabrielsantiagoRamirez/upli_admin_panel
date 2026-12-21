import { UserService } from './user.service';

describe('UserService sesión Master', () => {
  let service: UserService;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    service = new UserService();
  });

  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('mantiene access JWT solo en memoria y persiste un perfil sin tokens', () => {
    service.setCustomer({
      userId: 7,
      fullName: 'Tutor',
      roleId: 1,
      accountKind: 'Client',
      accessToken: ' access-jwt\r\n',
      refreshToken: ' refresh-jwt ',
    });

    expect(service.getCustomerAccessToken()).toBe('access-jwt');
    expect(sessionStorage.getItem('ciervo_master_refresh_token')).toBe('refresh-jwt');
    const persisted = localStorage.getItem('ciervo_master_profile') ?? '';
    expect(persisted).toContain('"fullName":"Tutor"');
    expect(persisted).not.toContain('access-jwt');
    expect(persisted).not.toContain('refresh-jwt');
    expect(persisted.toLowerCase()).not.toContain('token');
    expect(localStorage.getItem('customer')).toBeNull();
  });

  it('restaura solo el perfil cuando existe refresh en la misma pestaña', () => {
    service.setCustomer({
      userId: 7,
      fullName: 'Tutor',
      roleId: 1,
      accessToken: 'access-jwt',
      refreshToken: 'refresh-jwt',
    });

    const reloaded = new UserService();
    expect(reloaded.validateCustomerToken()).toBeTrue();
    expect(reloaded.customer().name).toBe('Tutor');
    expect(reloaded.getCustomerAccessToken()).toBeNull();
    expect(reloaded.getCustomerRefreshToken()).toBe('refresh-jwt');
  });

  it('mantiene ClientLogin legacy solo en memoria si no trae refresh', () => {
    service.setCustomer({
      id: 8,
      name: 'Cliente legacy',
      role: 1,
      authToken: 'legacy-access',
    });

    expect(service.getCustomerAccessToken()).toBe('legacy-access');
    expect(localStorage.getItem('ciervo_master_profile')).toBeNull();
    expect(sessionStorage.getItem('ciervo_master_refresh_token')).toBeNull();

    const reloaded = new UserService();
    expect(reloaded.validateCustomerToken()).toBeFalse();
    expect(reloaded.getCustomerAccessToken()).toBeNull();
  });

  it('conserva el refresh vigente si la renovación solo rota el access token', () => {
    service.setCustomer({
      userId: 7,
      fullName: 'Tutor',
      roleId: 1,
      accessToken: 'access-old',
      refreshToken: 'refresh-jwt',
    });
    const reloaded = new UserService();
    expect(reloaded.validateCustomerToken()).toBeTrue();

    reloaded.updateCustomerSession({ accessToken: 'access-new' });

    expect(reloaded.getCustomerAccessToken()).toBe('access-new');
    expect(reloaded.getCustomerRefreshToken()).toBe('refresh-jwt');
  });

  it('elimina una sesión legacy insegura en vez de migrar su JWT', () => {
    localStorage.setItem('customer', JSON.stringify({
      id: 9,
      name: 'Legacy',
      authToken: 'persisted-secret',
    }));

    expect(service.validateCustomerToken()).toBeFalse();
    expect(localStorage.getItem('customer')).toBeNull();
    expect(service.customer().authToken).toBe('');
  });

  it('limpia memoria, perfil y refresh al cerrar sesión', () => {
    service.setCustomer({
      userId: 7,
      fullName: 'Tutor',
      roleId: 1,
      accessToken: 'access-jwt',
      refreshToken: 'refresh-jwt',
    });
    localStorage.setItem('customer', '{"authToken":"old"}');

    service.deleteCustomer();

    expect(service.isCustomerLogged()).toBeFalse();
    expect(service.getCustomerAccessToken()).toBeNull();
    expect(service.getCustomerRefreshToken()).toBeNull();
    expect(localStorage.getItem('ciervo_master_profile')).toBeNull();
    expect(localStorage.getItem('customer')).toBeNull();
  });
});
