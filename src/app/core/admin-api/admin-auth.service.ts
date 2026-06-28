import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, Observable, of, switchMap, tap, throwError } from 'rxjs';
import { AdminLoginRequest, AdminRefreshTokenRequest, AdminSession } from './admin-auth.models';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import { AdminSessionService } from './admin-session.service';

/** Rutas de login que el backend puede usar (unificado o por rol). */
const PANEL_LOGIN_PATHS = [
  'auth/login',
  'auth/business/login',
  'auth/staff/login',
  'auth/admin/login',
] as const;

@Injectable({
  providedIn: 'root',
})
export class AdminAuthService {
  #http = inject(HttpClient);
  #sessionService = inject(AdminSessionService);

  login(request: AdminLoginRequest): Observable<ApiResponse<AdminSession> | AdminSession> {
    return this.panelLogin(request);
  }

  panelLogin(request: AdminLoginRequest): Observable<ApiResponse<AdminSession> | AdminSession> {
    const body = { email: request.email, user: request.email, password: request.password };
    return this.#tryLoginPaths(body, [...PANEL_LOGIN_PATHS], 0);
  }

  #tryLoginPaths(
    body: Record<string, string>,
    paths: string[],
    index: number,
  ): Observable<ApiResponse<AdminSession> | AdminSession> {
    if (index >= paths.length) {
      return throwError(() => ({ status: 401, message: 'Credenciales invalidas o cuenta no autorizada para el panel.' }));
    }
    const path = paths[index];
    return this.#http.post<ApiResponse<AdminSession> | AdminSession>(buildApiUrl(path), body).pipe(
      switchMap(response => {
        const apiResponse = response as ApiResponse<AdminSession>;
        if (apiResponse.status === false || apiResponse.success === false) {
          return throwError(() => ({ status: 401, message: apiResponse.msg ?? apiResponse.message ?? 'Login rechazado.' }));
        }
        const session = this.#extractSession(response);
        if (!session?.accessToken) {
          return throwError(() => ({ status: 401, message: 'Sin token en respuesta.' }));
        }
        this.#sessionService.setSession(session);
        if (this.#sessionService.isClient()) {
          this.#sessionService.clearSession();
          return throwError(() => ({ status: 403, message: 'Las cuentas de cliente no pueden acceder al panel administrativo.' }));
        }
        if (!this.#sessionService.canAccessAdminPanel()) {
          this.#sessionService.clearSession();
          return throwError(() => ({ status: 403, message: 'Rol no autorizado para el panel administrativo.' }));
        }
        return of(response);
      }),
      catchError(error => {
        const status = Number((error as { status?: number })?.status ?? 0);
        if (status === 401 || status === 403 || status === 404) {
          return this.#tryLoginPaths(body, paths, index + 1);
        }
        return throwError(() => error);
      }),
    );
  }

  #extractSession(response: ApiResponse<AdminSession> | AdminSession): AdminSession | null {
    const apiResponse = response as ApiResponse<AdminSession>;
    return apiResponse.value ?? apiResponse.data ?? response as AdminSession ?? null;
  }

  #persistSession(response: ApiResponse<AdminSession> | AdminSession): void {
    const session = this.#extractSession(response);
    if (session?.accessToken) this.#sessionService.setSession(session);
  }

  refreshToken(request: AdminRefreshTokenRequest): Observable<ApiResponse<AdminSession> | AdminSession> {
    return this.#http
      .post<ApiResponse<AdminSession> | AdminSession>(buildApiUrl('auth/refresh-token'), request)
      .pipe(tap(response => this.#persistSession(response)));
  }

  adminLogin(request: AdminLoginRequest): Observable<ApiResponse<AdminSession>> {
    return this.login(request) as Observable<ApiResponse<AdminSession>>;
  }

  businessLogin(request: AdminLoginRequest): Observable<ApiResponse<AdminSession>> {
    return this.login(request) as Observable<ApiResponse<AdminSession>>;
  }

  logout(): void {
    this.#sessionService.clearSession();
  }

  isAuthenticated(): boolean {
    return this.#sessionService.isAuthenticated();
  }
}
