import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { tap } from 'rxjs/operators';
import { Observable } from 'rxjs';
import { AdminLoginRequest, AdminSession } from './admin-auth.models';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import { AdminSessionService } from './admin-session.service';

@Injectable({
  providedIn: 'root',
})
export class AdminAuthService {
  #http = inject(HttpClient);
  #sessionService = inject(AdminSessionService);

  login(request: AdminLoginRequest): Observable<ApiResponse<AdminSession>> {
    return this.adminLogin(request);
  }

  adminLogin(request: AdminLoginRequest): Observable<ApiResponse<AdminSession>> {
    return this.#http
      .post<ApiResponse<AdminSession>>(buildApiUrl('auth/admin/login'), request)
      .pipe(
        tap((response) => {
          const session = response.value ?? response.data;
          if (session) this.#sessionService.setSession(session);
        })
      );
  }

  businessLogin(request: AdminLoginRequest): Observable<ApiResponse<AdminSession>> {
    return this.#http
      .post<ApiResponse<AdminSession>>(buildApiUrl('auth/business/login'), request)
      .pipe(
        tap((response) => {
          const session = response.value ?? response.data;
          if (session) this.#sessionService.setSession(session);
        })
      );
  }

  logout(): void {
    this.#sessionService.clearSession();
  }

  isAuthenticated(): boolean {
    return this.#sessionService.isAuthenticated();
  }
}
