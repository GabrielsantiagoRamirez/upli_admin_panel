import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs/operators';
import { Observable } from 'rxjs';
import { AdminLoginRequest, AdminRefreshTokenRequest, AdminSession } from './admin-auth.models';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import { AdminSessionService } from './admin-session.service';

@Injectable({
  providedIn: 'root',
})
export class AdminAuthService {
  #http = inject(HttpClient);
  #sessionService = inject(AdminSessionService);

  login(request: AdminLoginRequest): Observable<ApiResponse<AdminSession> | AdminSession> {
    return this.#http
      .post<ApiResponse<AdminSession> | AdminSession>(buildApiUrl('auth/login'), request)
      .pipe(
        tap((response) => {
          const apiResponse = response as ApiResponse<AdminSession>;
          const session = apiResponse.value ?? apiResponse.data ?? response as AdminSession;
          if (session?.accessToken) this.#sessionService.setSession(session);
        })
      );
  }

  refreshToken(request: AdminRefreshTokenRequest): Observable<ApiResponse<AdminSession> | AdminSession> {
    return this.#http
      .post<ApiResponse<AdminSession> | AdminSession>(buildApiUrl('auth/refresh-token'), request)
      .pipe(
        tap((response) => {
          const apiResponse = response as ApiResponse<AdminSession>;
          const session = apiResponse.value ?? apiResponse.data ?? response as AdminSession;
          if (session?.accessToken) this.#sessionService.setSession(session);
        })
      );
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
