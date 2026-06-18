import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AdminSessionService } from './admin-session.service';
import { environment } from '../../../environments/environment';
import { Router } from '@angular/router';
import { HttpClient, HttpRequest } from '@angular/common/http';
import { catchError, finalize, Observable, shareReplay, switchMap, throwError } from 'rxjs';
import { ApiResponse } from './api-response.models';
import { AdminSession } from './admin-auth.models';
import { buildApiUrl } from './api-url.util';

function normalizeApiRoot(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  return trimmed.replace(/\/api$/i, '');
}

let refreshRequest$: Observable<ApiResponse<AdminSession> | AdminSession> | null = null;

function isAuthEndpoint(url: string): boolean {
  return /\/auth\/(login|admin\/login|business\/login|staff\/login|refresh-token)$/i.test(url);
}

function withBearer(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  return req.clone({
    setHeaders: {
      Authorization: `Bearer ${token}`,
    },
  });
}

function extractSession(response: ApiResponse<AdminSession> | AdminSession): AdminSession | null {
  const apiResponse = response as ApiResponse<AdminSession>;
  return apiResponse.value ?? apiResponse.data ?? response as AdminSession ?? null;
}

export const adminAuthInterceptor: HttpInterceptorFn = (req, next) => {
  const sessionService = inject(AdminSessionService);
  const router = inject(Router);
  const http = inject(HttpClient);
  const token = sessionService.getToken();
  const apiRoot = normalizeApiRoot(environment.apiUrl);
  const isApiRequest = req.url.startsWith(apiRoot) || req.url.startsWith('/api/');
  const shouldAttachToken = Boolean(token && isApiRequest && !isAuthEndpoint(req.url));

  const handle = (request: typeof req) => next(request).pipe(
    catchError((error) => {
      const status = Number(error?.status ?? 0);
      if (status !== 401 || !isApiRequest || isAuthEndpoint(req.url)) {
        return throwError(() => error);
      }

      const refreshToken = sessionService.getRefreshToken();
      if (!refreshToken) {
        sessionService.clearSession();
        router.navigate(['/login']);
        return throwError(() => error);
      }

      if (!refreshRequest$) {
        refreshRequest$ = http
          .post<ApiResponse<AdminSession> | AdminSession>(
            buildApiUrl('auth/refresh-token'),
            { refreshToken }
          )
          .pipe(
            shareReplay(1),
            finalize(() => {
              refreshRequest$ = null;
            })
          );
      }

      return refreshRequest$.pipe(
        switchMap((response) => {
          const session = extractSession(response);
          if (!session?.accessToken) {
            sessionService.clearSession();
            router.navigate(['/login']);
            return throwError(() => error);
          }
          sessionService.setSession(session);
          return next(withBearer(req, session.accessToken));
        }),
        catchError((refreshError) => {
          sessionService.clearSession();
          router.navigate(['/login']);
          return throwError(() => refreshError);
        })
      );
    })
  );

  if (!shouldAttachToken) {
    return handle(req);
  }

  return handle(withBearer(req, token as string));
};
