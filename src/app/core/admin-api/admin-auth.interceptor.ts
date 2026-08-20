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
  return /\/auth\/(login|admin\/login|business\/login|staff\/login|refresh-token|logout|request-password-recovery|recover-password)$/i.test(url);
}

function isPublicRegistrationEndpoint(url: string): boolean {
  return /\/business-(owner-requests|categories)(\/|$|\?)/i.test(url);
}

function shouldAttachAdminToken(url: string, token: string | null, isApiRequest: boolean): boolean {
  return Boolean(
    token &&
    isApiRequest &&
    !isAuthEndpoint(url) &&
    !isPublicRegistrationEndpoint(url)
  );
}

function forceLogout(sessionService: AdminSessionService, router: Router): void {
  const returnUrl = router.url.startsWith('/') && !router.url.startsWith('//') && !router.url.startsWith('/login')
    ? router.url
    : null;
  sessionService.clearSession();
  router.navigate(['/login'], { queryParams: returnUrl ? { returnUrl } : undefined });
}

function rejectIfInactive(sessionService: AdminSessionService, router: Router): boolean {
  if (!sessionService.isInactive()) return false;
  forceLogout(sessionService, router);
  return true;
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, '').trim();
}

function withBearer(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  const sanitized = sanitizeHeaderValue(token);
  if (!sanitized) return req;
  return req.clone({
    setHeaders: {
      Authorization: `Bearer ${sanitized}`,
    },
  });
}

function withCorrelationId(req: HttpRequest<unknown>): HttpRequest<unknown> {
  if (req.headers.has('X-Correlation-ID')) return req;
  const correlationId = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return req.clone({ setHeaders: { 'X-Correlation-ID': correlationId } });
}

function extractSession(response: ApiResponse<AdminSession> | AdminSession): AdminSession | null {
  const apiResponse = response as ApiResponse<AdminSession>;
  return apiResponse.value ?? apiResponse.data ?? response as AdminSession ?? null;
}

function refreshSession(
  http: HttpClient,
  sessionService: AdminSessionService
): Observable<ApiResponse<AdminSession> | AdminSession> {
  const refreshToken = sessionService.getRefreshToken();
  if (!refreshToken) return throwError(() => new Error('No hay refresh token.'));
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
  return refreshRequest$;
}

export const adminAuthInterceptor: HttpInterceptorFn = (req, next) => {
  const sessionService = inject(AdminSessionService);
  const router = inject(Router);
  const http = inject(HttpClient);
  const isMasterContext = router.url === '/master' || router.url.startsWith('/master/');
  const token = isMasterContext ? null : sessionService.getToken();
  const apiRoot = normalizeApiRoot(environment.apiUrl);
  const isApiRequest = req.url.startsWith(apiRoot) || req.url.startsWith('/api/');
  const shouldAttachToken = shouldAttachAdminToken(req.url, token, isApiRequest);
  const correlatedRequest = isApiRequest ? withCorrelationId(req) : req;

  const handle = (request: typeof req) => next(request).pipe(
    catchError((error) => {
      const status = Number(error?.status ?? 0);
      if (status !== 401 || !isApiRequest || isAuthEndpoint(req.url) || !shouldAttachToken) {
        return throwError(() => error);
      }

      if (rejectIfInactive(sessionService, router)) {
        return throwError(() => error);
      }
      if (!sessionService.getRefreshToken()) {
        forceLogout(sessionService, router);
        return throwError(() => error);
      }

      return refreshSession(http, sessionService).pipe(
        switchMap((response) => {
          const session = extractSession(response);
          if (!session?.accessToken) {
            forceLogout(sessionService, router);
            return throwError(() => error);
          }
          sessionService.updateSession(session);
          sessionService.touchActivity();
          return next(withBearer(correlatedRequest, session.accessToken));
        }),
        catchError((refreshError) => {
          forceLogout(sessionService, router);
          return throwError(() => refreshError);
        })
      );
    })
  );

  if (isApiRequest && !isMasterContext && !isAuthEndpoint(req.url) && rejectIfInactive(sessionService, router)) {
    return throwError(() => new Error('Sesión cerrada por inactividad.'));
  }

  const canRestoreSession = isApiRequest
    && !isMasterContext
    && !token
    && !!sessionService.getRefreshToken()
    && !isAuthEndpoint(req.url)
    && !isPublicRegistrationEndpoint(req.url);
  if (canRestoreSession) {
    return refreshSession(http, sessionService).pipe(
      switchMap((response) => {
        const session = extractSession(response);
        if (!session?.accessToken) {
          forceLogout(sessionService, router);
          return throwError(() => new Error('La renovación no devolvió access token.'));
        }
        sessionService.updateSession(session);
        sessionService.touchActivity();
        return handle(withBearer(correlatedRequest, session.accessToken));
      }),
      catchError((error) => {
        forceLogout(sessionService, router);
        return throwError(() => error);
      })
    );
  }

  if (!shouldAttachToken) {
    return handle(correlatedRequest);
  }

  return handle(withBearer(correlatedRequest, token as string));
};
