import { Injectable } from '@angular/core';
import { AdminSession } from './admin-auth.models';

const ADMIN_SESSION_KEY = 'ciervo_admin_session';

@Injectable({
  providedIn: 'root',
})
export class AdminSessionService {
  setSession(session: AdminSession): void {
    localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(this.normalizeSession(session)));
  }

  updateSession(patch: Partial<AdminSession>): void {
    const current = this.getSession() ?? {};
    this.setSession({ ...current, ...patch });
  }

  getSession(): AdminSession | null {
    const raw = localStorage.getItem(ADMIN_SESSION_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AdminSession;
    } catch {
      return null;
    }
  }

  getToken(): string | null {
    const session = this.getSession();
    return this.sanitizeToken(session?.accessToken ?? session?.token ?? session?.authToken ?? null);
  }

  getRefreshToken(): string | null {
    const session = this.getSession();
    return this.sanitizeToken(session?.refreshToken ?? null);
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
    localStorage.removeItem(ADMIN_SESSION_KEY);
  }

  isAuthenticated(): boolean {
    return !!this.getToken();
  }

  isSuperAdmin(): boolean {
    const session = this.getSession();
    if (!session) return false;
    const accountKind = String(session.accountKind ?? '').toLowerCase();
    return accountKind === 'platformadmin' || accountKind === 'superadmin'
      || String(session.roleName ?? session.role ?? '').toLowerCase() === 'superadmin'
      || Number(session.roleId) === 3;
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
      || (Number(session.roleId) === 2 && accountKind.includes('business'));
  }

  isBusinessAdmin(): boolean {
    return this.isBusinessOwner();
  }

  canAccessAdminPanel(): boolean {
    return this.isAuthenticated() && (this.isSuperAdmin() || this.isBusinessOwner() || this.isBusinessStaff());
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

  private toNumberIfNumeric(value: unknown): unknown {
    if (typeof value !== 'string') return value;
    const numericValue = Number(value);
    return Number.isNaN(numericValue) ? value : numericValue;
  }
}
