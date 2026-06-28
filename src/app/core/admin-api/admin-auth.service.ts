import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs/operators';
import { catchError, Observable, throwError } from 'rxjs';
import { AdminLoginRequest, AdminRefreshTokenRequest, AdminSession } from './admin-auth.models';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import { AdminSessionService } from './admin-session.service';

type PanelLoginPath = 'auth/business/login' | 'auth/staff/login' | 'auth/admin/login';

@Injectable({
  providedIn: 'root',
})
export class AdminAuthService {
  #http = inject(HttpClient);
  #sessionService = inject(AdminSessionService);

  /** Login unificado del panel: prueba negocio, staff y admin (contrato MVP). */
  login(request: AdminLoginRequest): Observable<ApiResponse<AdminSession> | AdminSession> {
    return this.panelLogin(request);
  }

  panelLogin(request: AdminLoginRequest): Observable<ApiResponse<AdminSession> | AdminSession> {
    const body = { email: request.email, user: request.email, password: request.password };
    return this.#postLogin('auth/business/login', body).pipe(
      catchError(error => this.#shouldTryNextLogin(error)
        ? this.#postLogin('auth/staff/login', body)
        : throwError(() => error)),
      catchError(error => this.#shouldTryNextLogin(error)
        ? this.#postLogin('auth/admin/login', body)
        : throwError(() => error)),
    );
  }

  #postLogin(path: PanelLoginPath, body: Record<string, string>): Observable<ApiResponse<AdminSession> | AdminSession> {
    return this.#http.post<ApiResponse<AdminSession> | AdminSession>(buildApiUrl(path), body).pipe(
      tap(response => this.#persistSession(response)),
    );
  }

  #shouldTryNextLogin(error: unknown): boolean {
    const status = Number((error as { status?: number })?.status ?? 0);
    return status === 401 || status === 403 || status === 404;
  }

  #persistSession(response: ApiResponse<AdminSession> | AdminSession): void {
    const apiResponse = response as ApiResponse<AdminSession>;
    const session = apiResponse.value ?? apiResponse.data ?? response as AdminSession;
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
