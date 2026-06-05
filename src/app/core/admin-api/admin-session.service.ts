import { Injectable } from '@angular/core';
import { AdminSession } from './admin-auth.models';

const ADMIN_SESSION_KEY = 'ciervo_admin_session';

@Injectable({
  providedIn: 'root',
})
export class AdminSessionService {
  setSession(session: AdminSession): void {
    localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(session));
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
    return session?.accessToken ?? session?.token ?? session?.authToken ?? null;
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

  clearSession(): void {
    localStorage.removeItem(ADMIN_SESSION_KEY);
  }

  isAuthenticated(): boolean {
    return !!this.getToken();
  }

  isSuperAdmin(): boolean {
    const session = this.getSession();
    const role = this.getRole();
    return (
      session?.accountKind === 'PlatformAdmin' ||
      role === 3 ||
      role === 'SuperAdmin' ||
      role === 'super_admin' ||
      role === 'SUPER_ADMIN'
    );
  }

  isBusinessAdmin(): boolean {
    const session = this.getSession();
    const role = this.getRole();
    return (
      session?.accountKind === 'BusinessUser' ||
      role === 2 ||
      role === 'BusinessAdmin' ||
      role === 'business_admin' ||
      role === 'BUSINESS_ADMIN' ||
      role === 'Owner' ||
      role === 'owner' ||
      role === 'Dueño' ||
      role === 'Dueno'
    );
  }

  canAccessAdminPanel(): boolean {
    return this.isAuthenticated() && (this.isSuperAdmin() || this.isBusinessAdmin());
  }
}
