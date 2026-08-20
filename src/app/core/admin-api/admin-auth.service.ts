import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, finalize, Observable, of, switchMap, tap, throwError } from 'rxjs';
import { AdminLoginRequest, AdminRefreshTokenRequest, AdminSession } from './admin-auth.models';
import { ApiResponse, isApiFailure } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import { AdminSessionService } from './admin-session.service';

/** Un solo formulario; compatibilidad con login unificado y endpoints por rol. */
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
    const body = { email: request.email, user: request.email, password: request.password };
    return this.#tryLoginPaths(body, [...PANEL_LOGIN_PATHS], 0);
  }

  #tryLoginPaths(
    body: Record<string, string>,
    paths: string[],
    index: number,
  ): Observable<ApiResponse<AdminSession> | AdminSession> {
    if (index >= paths.length) {
      return throwError(() => ({
        status: 401,
        message: 'Credenciales inválidas o cuenta no autorizada para el panel.',
      }));
    }

    return this.#http
      .post<ApiResponse<AdminSession> | AdminSession>(buildApiUrl(paths[index]), body)
      .pipe(
      switchMap(response => {
        const apiResponse = response as ApiResponse<AdminSession>;
        if (isApiFailure(apiResponse)) {
          return throwError(() => ({ status: 401, message: apiResponse.msg ?? apiResponse.message ?? 'Login rechazado.' }));
        }
        const session = this.#extractSession(response);
        if (!session?.accessToken) {
          return throwError(() => ({ status: 401, message: 'Sin token en respuesta.' }));
        }
        this.#sessionService.setSession(session);
        if (this.#sessionService.isClient() || !this.#sessionService.canAccessAdminPanel()) {
          this.#sessionService.clearSession();
          return throwError(() => ({ status: 403, message: 'Rol no autorizado para el panel administrativo.' }));
        }
        return of(response);
      }),
      catchError(error => {
        const status = Number((error as { status?: number })?.status ?? 0);
        const endpointUnavailable = status === 404 || status === 405;
        if (index === 0 && !endpointUnavailable) {
          return throwError(() => error);
        }
        if (status === 401 || status === 403 || endpointUnavailable) {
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
    if (session?.accessToken) this.#sessionService.updateSession(session);
  }

  refreshToken(request: AdminRefreshTokenRequest): Observable<ApiResponse<AdminSession> | AdminSession> {
    return this.#http
      .post<ApiResponse<AdminSession> | AdminSession>(buildApiUrl('auth/refresh-token'), request)
      .pipe(tap(response => this.#persistSession(response)));
  }

  logout(): Observable<unknown> {
    const refreshToken = this.#sessionService.getRefreshToken();
    if (!refreshToken) {
      this.#sessionService.clearSession();
      return of(null);
    }
    return this.#http
      .post(buildApiUrl('auth/logout'), { refreshToken })
      .pipe(finalize(() => this.#sessionService.clearSession()));
  }

  /** Anónimo: envía OTP al correo (mensaje genérico aunque no exista). */
  requestPasswordRecovery(email: string) {
    return this.#http.post<ApiResponse<{ sent?: boolean } | null>>(
      buildApiUrl('auth/request-password-recovery'),
      { email: email.trim() },
    );
  }

  /** Anónimo: confirma OTP + nueva clave. */
  recoverPassword(payload: { email: string; code: string; newPassword: string }) {
    return this.#http.post<ApiResponse<unknown>>(buildApiUrl('auth/recover-password'), {
      user: payload.email.trim(),
      code: String(payload.code).trim(),
      newPassword: payload.newPassword,
    });
  }

  isAuthenticated(): boolean {
    return this.#sessionService.isAuthenticated();
  }
}
