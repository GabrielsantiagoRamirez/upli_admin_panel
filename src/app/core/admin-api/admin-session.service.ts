import { Injectable } from '@angular/core';
import { AdminSession } from './admin-auth.models';

const ADMIN_SESSION_KEY = 'ciervo_admin_session';
const ADMIN_REFRESH_TOKEN_KEY = 'ciervo_admin_refresh_token';
const ADMIN_LAST_ACTIVITY_KEY = 'ciervo_admin_last_activity';
/** Cierre automático solo tras 30 min sin actividad (minimizar/reabrir no debe cerrar). */
export const ADMIN_INACTIVITY_LIMIT_MS = 30 * 60 * 1000;

@Injectable({
  providedIn: 'root',
})
export class AdminSessionService {
  private accessToken: string | null = null;

  setSession(session: AdminSession): void {
    const normalized = this.normalizeSession(session);
    this.accessToken = this.sanitizeToken(normalized.accessToken ?? normalized.token ?? normalized.authToken);
    const refreshToken = this.sanitizeToken(normalized.refreshToken);
    if (refreshToken) this.persistRefreshToken(refreshToken);

    const safeSession = this.withoutTokens(normalized);
    localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(safeSession));
    this.touchActivity();
  }

  updateSession(patch: Partial<AdminSession>): void {
    const current = this.getSession() ?? {};
    this.setSession({ ...current, ...patch });
  }

  /** Actualiza metadatos de perfil sin renovar tokens ni reiniciar actividad. */
  patchSessionMeta(patch: Partial<AdminSession>): void {
    const current = this.getSession() ?? {};
    const merged = this.withoutTokens({ ...current, ...patch });
    localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(merged));
  }

  getSession(): AdminSession | null {
    const raw = localStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) return null;
    try {
      const stored = JSON.parse(raw) as AdminSession;
      const legacyRefreshToken = this.sanitizeToken(this.normalizeSession(stored).refreshToken);
      if (!this.getRefreshToken() && legacyRefreshToken) {
        this.persistRefreshToken(legacyRefreshToken);
      }
      const safeSession = this.withoutTokens(stored);
      localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(safeSession));
      return {
        ...safeSession,
        accessToken: this.accessToken ?? undefined,
        refreshToken: this.getRefreshToken() ?? undefined,
      };
    } catch {
      return null;
    }
  }

  getToken(): string | null {
    return this.accessToken;
  }

  getRefreshToken(): string | null {
    // localStorage sobrevive minimizar/recargar en mobile; sessionStorage legacy como fallback.
    const fromLocal = this.sanitizeToken(localStorage.getItem(ADMIN_REFRESH_TOKEN_KEY));
    if (fromLocal) return fromLocal;
    const fromSession = this.sanitizeToken(sessionStorage.getItem(ADMIN_REFRESH_TOKEN_KEY));
    if (fromSession) {
      this.persistRefreshToken(fromSession);
      return fromSession;
    }
    return null;
  }

  touchActivity(): void {
    localStorage.setItem(ADMIN_LAST_ACTIVITY_KEY, String(Date.now()));
  }

  getLastActivityAt(): number | null {
    const raw = localStorage.getItem(ADMIN_LAST_ACTIVITY_KEY);
    if (!raw) return null;
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  isInactive(limitMs = ADMIN_INACTIVITY_LIMIT_MS): boolean {
    if (!this.getRefreshToken() && !this.getToken()) return false;
    const last = this.getLastActivityAt();
    if (last == null) {
      // Sesiones antiguas sin marca: no expulsar; arrancar el reloj ahora.
      this.touchActivity();
      return false;
    }
    return Date.now() - last > limitMs;
  }

  getRole(): string | number | null {
    const session = this.getSession();
    return session?.roleId ?? session?.role ?? null;
  }

  getUserId(): string | number | null {
    const session = this.getSession();
    return session?.userId ?? session?.id ?? null;
  }

  getBusinessId(): string {
    const session = this.getSession();
    const businessId = session?.businessId ?? session?.clubId ?? '';
    return businessId === undefined || businessId === null ? '' : String(businessId);
  }

  getPermissions(): string[] {
    const session = this.getSession();
    const source = session?.permissions?.length ? session.permissions : session?.permissionsJson;
    if (Array.isArray(source)) return source.map(permission => String(permission).trim()).filter(Boolean);
    if (typeof source !== 'string' || !source.trim()) return [];
    try {
      const parsed = JSON.parse(source) as unknown;
      return Array.isArray(parsed) ? parsed.map(permission => String(permission).trim()).filter(Boolean) : [];
    } catch {
      return source.split(',').map(permission => permission.trim()).filter(Boolean);
    }
  }

  hasPermission(permission: string): boolean {
    return this.getPermissions().includes(permission);
  }

  clearSession(): void {
    this.accessToken = null;
    localStorage.removeItem(ADMIN_SESSION_KEY);
    localStorage.removeItem(ADMIN_REFRESH_TOKEN_KEY);
    localStorage.removeItem(ADMIN_LAST_ACTIVITY_KEY);
    sessionStorage.removeItem(ADMIN_REFRESH_TOKEN_KEY);
  }

  isAuthenticated(): boolean {
    if (this.isInactive()) {
      this.clearSession();
      return false;
    }
    return !!(this.getToken() || this.getRefreshToken());
  }

  isSuperAdmin(): boolean {
    const session = this.getSession();
    if (!session) return false;
    const accountKind = String(session.accountKind ?? '').toLowerCase();
    return accountKind === 'platformadmin' || Number(session.roleId) === 3;
  }

  isClient(): boolean {
    const session = this.getSession();
    if (!session) return false;
    const accountKind = String(session.accountKind ?? '').toLowerCase();
    return accountKind === 'client' || Number(session.roleId) === 1;
  }

  isBusinessStaff(): boolean {
    const session = this.getSession();
    if (!session || this.isSuperAdmin() || this.isClient()) return false;
    const accountKind = String(session.accountKind ?? '').toLowerCase();
    const businessRoleId = Number(session.businessRoleId ?? 0);
    return accountKind === 'businessstaff' || businessRoleId === 2;
  }

  isBusinessOwner(): boolean {
    const session = this.getSession();
    if (!session || this.isSuperAdmin() || this.isClient() || this.isBusinessStaff()) return false;
    const accountKind = String(session.accountKind ?? '').toLowerCase();
    const businessRoleId = Number(session.businessRoleId ?? 0);
    return accountKind === 'businessowner' || accountKind === 'owner' || businessRoleId === 1
      || accountKind === 'businessuserowner';
  }

  isBusinessAdmin(): boolean {
    return this.isBusinessOwner();
  }

  canAccessAdminPanel(): boolean {
    return this.isAuthenticated() && (this.isSuperAdmin() || this.isBusinessOwner() || this.isBusinessStaff());
  }

  private persistRefreshToken(refreshToken: string): void {
    localStorage.setItem(ADMIN_REFRESH_TOKEN_KEY, refreshToken);
    sessionStorage.removeItem(ADMIN_REFRESH_TOKEN_KEY);
  }

  private normalizeSession(session: AdminSession): AdminSession {
    const record = session as Record<string, unknown>;
    const accessToken = this.firstString(
      session.accessToken,
      session.token,
      session.authToken,
      record['access_token'],
      record['ACCESS_TOKEN'],
      record['jwt'],
      record['JWT']
    );
    const refreshToken = this.firstString(
      session.refreshToken,
      record['refresh_token'],
      record['REFRESH_TOKEN']
    );
    const roleId = this.firstValue(session.roleId, record['role_id'], record['ROLE_ID']);
    const roleName = this.firstString(session.roleName, record['role_name'], record['ROLE_NAME'], session.role);
    const userId = this.firstValue(session.userId, record['user_id'], record['USER_ID'], session.id);
    const businessId = this.firstValue(session.businessId, record['business_id'], record['BUSINESS_ID']);
    const clubId = this.firstValue(session.clubId, record['club_id'], record['CLUB_ID'], businessId);
    const accountKind = this.firstString(session.accountKind, record['account_kind'], record['ACCOUNT_KIND']);
    const businessRoleId = this.firstValue(session.businessRoleId, record['business_role_id'], record['BUSINESS_ROLE_ID']);
    const permissions = this.firstValue(session.permissions, record['permissions'], record['PERMISSIONS']);
    const permissionsJson = this.firstValue(session.permissionsJson, record['permissions_json'], record['PERMISSIONS_JSON']);
    const ciervoId = this.firstString(
      session.ciervoId,
      session.ciervoUserCode,
      session.ciervoCode,
      record['ciervo_id'],
      record['ciervoUserCode'],
      record['CiervoId']
    );
    const username = this.firstString(
      session.username,
      session.userName,
      record['user_name'],
      record['Username']
    );

    return {
      ...session,
      accessToken: accessToken ?? session.accessToken,
      refreshToken: refreshToken ?? session.refreshToken,
      roleId: this.toNumberIfNumeric(roleId) as number | undefined,
      roleName: roleName ?? session.roleName,
      userId: userId as string | number | undefined,
      businessId: businessId as string | number | undefined,
      clubId: clubId as string | number | undefined,
      businessRoleId: this.toNumberIfNumeric(businessRoleId) as number | undefined,
      accountKind: accountKind ?? session.accountKind,
      permissions: Array.isArray(permissions) ? permissions as string[] : session.permissions,
      permissionsJson: permissionsJson as string | string[] | undefined,
      ciervoId: ciervoId ?? session.ciervoId,
      ciervoUserCode: ciervoId ?? session.ciervoUserCode,
      username: username?.replace(/^@+/, '') ?? session.username,
    };
  }

  private firstValue(...values: unknown[]): unknown {
    return values.find((value) => value !== undefined && value !== null && value !== '');
  }

  private firstString(...values: unknown[]): string | undefined {
    const value = this.firstValue(...values);
    if (value === undefined) return undefined;
    return this.sanitizeToken(String(value)) ?? undefined;
  }

  private sanitizeToken(value: string | null | undefined): string | null {
    if (value === undefined || value === null) return null;
    const sanitized = String(value).replace(/[\r\n]+/g, '').trim();
    return sanitized || null;
  }

  private withoutTokens(session: AdminSession): AdminSession {
    const safe = { ...session } as Record<string, unknown>;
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
    return safe as AdminSession;
  }

  private toNumberIfNumeric(value: unknown): unknown {
    if (typeof value !== 'string') return value;
    const numericValue = Number(value);
    return Number.isNaN(numericValue) ? value : numericValue;
  }
}
