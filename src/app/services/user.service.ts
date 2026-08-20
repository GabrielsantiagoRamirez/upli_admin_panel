import { Injectable, signal } from '@angular/core';
import { LoginResponse } from '../interfaces/login-response';
import { Button } from '../interfaces/button';
import { HttpHeaders } from '@angular/common/http';

const initialValue: LoginResponse = {
  id: 0,
  name: '',
  authToken: '',
  expiresIn: undefined,
  role: 0,
};
const ADMIN_SESSION_KEY = 'ciervo_admin_session';
const MASTER_PROFILE_KEY = 'ciervo_master_profile';
const MASTER_REFRESH_TOKEN_KEY = 'ciervo_master_refresh_token';
const LEGACY_CUSTOMER_KEY = 'customer';

@Injectable({
  providedIn: 'root',
})
export class UserService {
  isLogged = signal(false);
  isClubUserLogged = signal(false);
  isCustomerLogged = signal(false);
  user = signal<LoginResponse>(initialValue);
  customer = signal<LoginResponse>(initialValue);
  clubUser = signal<LoginResponse>(initialValue);
  clubUserButtons = signal<Button[]>([]);

  clubUserButtonList: Button[] = [
    // {
    //   id: 101,
    //   name: 'Usuarios',
    //   routerLink: '/store-users',
    //   icon: '',
    //   roles: [RolEnum.StoreAdmin]
    // },
    // {
    //   id: 201,
    //   name: 'Mis Productos',
    //   routerLink: '/store-products',
    //   icon: '',
    //   roles: [RolEnum.StoreAdmin]
    // },
    // {
    //   id: 202,
    //   name: 'Pedidos',
    //   routerLink: '/store-orders',
    //   icon: '',
    //   roles: [RolEnum.StoreAdmin, RolEnum.StoreUser]
    // }
  ];



  validateToken() {
    // La sesión administrativa segura la gestiona AdminSessionService.
    // El JSON local es solo perfil y nunca constituye autenticación.
    return false;
  }

  validateStoreUserToken() {
    const raw = localStorage.getItem('clubUser');
    if (!raw) return false;
    const user = JSON.parse(raw);
    this.clubUser.set(user);

    if (user)
      this.clubUserButtons.set(
        this.clubUserButtonList.filter((x) => x.roles.includes(user.role))
      );

    return user ? true : false;
  }

  validateCustomerToken() {
    localStorage.removeItem(LEGACY_CUSTOMER_KEY);

    if (this.getCustomerAccessToken()) {
      this.isCustomerLogged.set(true);
      return true;
    }

    const refreshToken = this.getCustomerRefreshToken();
    const rawProfile = localStorage.getItem(MASTER_PROFILE_KEY);
    if (!refreshToken || !rawProfile) {
      this.clearCustomerStorage();
      return false;
    }

    try {
      const profile = this.withoutTokens(JSON.parse(rawProfile) as LoginResponse);
      this.customer.set({ ...initialValue, ...profile, authToken: '' });
      this.isCustomerLogged.set(true);
      return true;
    } catch {
      this.clearCustomerStorage();
      return false;
    }
  }

  setUser(usuario: LoginResponse) {
    localStorage.removeItem(ADMIN_SESSION_KEY);
    this.isLogged.set(true);
    this.user.set(usuario);
  }

  setStoreUser(usuario: LoginResponse) {
    localStorage.setItem('clubUser', JSON.stringify(usuario));
    this.isClubUserLogged.set(true);
    this.clubUser.set(usuario);
  }

  setCustomer(usuario: LoginResponse) {
    const normalized = this.normalizeCustomer(usuario);
    const refreshToken = this.sanitizeToken(normalized.refreshToken);
    localStorage.removeItem(LEGACY_CUSTOMER_KEY);

    if (refreshToken) {
      sessionStorage.setItem(MASTER_REFRESH_TOKEN_KEY, refreshToken);
      localStorage.setItem(
        MASTER_PROFILE_KEY,
        JSON.stringify(this.withoutTokens(normalized))
      );
    } else {
      this.clearCustomerStorage();
    }

    this.customer.set(normalized);
    this.isCustomerLogged.set(true);
  }

  updateCustomerSession(usuario: LoginResponse) {
    this.setCustomer({
      ...this.customer(),
      ...usuario,
      refreshToken: usuario.refreshToken ?? this.getCustomerRefreshToken() ?? undefined,
    });
  }

  deleteUser() {
    localStorage.removeItem(ADMIN_SESSION_KEY);
    this.isLogged.set(false);
    this.user.set(initialValue);
  }

  deleteStoreUser() {
    localStorage.removeItem('clubUser');
    this.isClubUserLogged.set(false);
    this.clubUser.set(initialValue);
  }

  deleteCustomer() {
    this.clearCustomerStorage();
    this.isCustomerLogged.set(false);
    this.customer.set(initialValue);
  }

  getHeaders = () =>
    new HttpHeaders()
      .append('Content-Type', 'application/json')
      .append('Authorization', `Bearer ${this.user().authToken}`);

  getHeadersCustomer = () =>
    new HttpHeaders()
      .append('Content-Type', 'application/json')
      .append('Authorization', `Bearer ${this.getCustomerAccessToken() ?? ''}`);

  getHeadersClubUser = () =>
    new HttpHeaders()
      .append('Content-Type', 'application/json')
      .append('Authorization', `Bearer ${this.clubUser().authToken}`);

  isClubUserLoggedIn(): boolean {
    const user = this.clubUser();
    return !!user && !!user.authToken;
  }

  isClientUserLoggedIn(): boolean {
    return !!this.getCustomerAccessToken();
  }

  getCustomerAccessToken(): string | null {
    const user = this.customer();
    return this.sanitizeToken(user.accessToken ?? user.authToken ?? user.token);
  }

  getCustomerRefreshToken(): string | null {
    return this.sanitizeToken(sessionStorage.getItem(MASTER_REFRESH_TOKEN_KEY));
  }

  private normalizeCustomer(usuario: LoginResponse): LoginResponse {
    const accessToken = this.sanitizeToken(
      usuario.accessToken ?? usuario.authToken ?? usuario.token
    ) ?? '';
    const refreshToken = this.sanitizeToken(usuario.refreshToken) ?? undefined;
    return {
      ...usuario,
      id: usuario.id ?? usuario.userId ?? 0,
      userId: usuario.userId ?? usuario.id,
      name: usuario.name ?? usuario.fullName ?? '',
      fullName: usuario.fullName ?? usuario.name,
      role: usuario.role ?? usuario.roleId ?? 0,
      roleId: usuario.roleId ?? usuario.role,
      authToken: accessToken,
      accessToken,
      refreshToken,
    };
  }

  private withoutTokens(usuario: LoginResponse): LoginResponse {
    const safe = { ...usuario };
    const tokenKeys = new Set([
      'token',
      'jwt',
      'accesstoken',
      'access_token',
      'authtoken',
      'auth_token',
      'refreshtoken',
      'refresh_token',
    ]);
    Object.keys(safe).forEach((key) => {
      if (tokenKeys.has(key.toLowerCase())) delete safe[key];
    });
    return safe;
  }

  private sanitizeToken(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const sanitized = value.replace(/[\r\n]+/g, '').trim();
    return sanitized || null;
  }

  private clearCustomerStorage(): void {
    localStorage.removeItem(LEGACY_CUSTOMER_KEY);
    localStorage.removeItem(MASTER_PROFILE_KEY);
    sessionStorage.removeItem(MASTER_REFRESH_TOKEN_KEY);
    for (let index = sessionStorage.length - 1; index >= 0; index--) {
      const key = sessionStorage.key(index);
      if (key?.startsWith('ciervo_kids_event_cursor:') || key === 'ciervo_movie_event_cursor') {
        sessionStorage.removeItem(key);
      }
    }
  }
}
