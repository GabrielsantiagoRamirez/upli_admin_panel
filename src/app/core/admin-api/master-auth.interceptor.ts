import { HttpClient, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, finalize, Observable, shareReplay, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LoginResponse } from '../../interfaces/login-response';
import { UserService } from '../../services/user.service';
import { buildApiUrl } from './api-url.util';
import { safeMasterReturnUrl } from './master-navigation.util';

function isApiRequest(url: string): boolean {
  const apiRoot = environment.apiUrl.trim().replace(/\/+$/, '').replace(/\/api$/i, '');
  return url.startsWith(apiRoot) || url.startsWith('/api/');
}

function sanitizeToken(token: string): string {
  return token.replace(/[\r\n]+/g, '').trim();
}

type RefreshResponse = {
  status?: boolean;
  value?: LoginResponse;
  data?: LoginResponse;
} & Partial<LoginResponse>;

let refreshRequest$: Observable<RefreshResponse> | null = null;

function isAuthEndpoint(url: string): boolean {
  return /\/(?:Login\/ClientLogin|auth\/(?:user\/login|login|refresh-token|logout|request-password-recovery|recover-password))$/i.test(
    url.split('?')[0]
  );
}

function withBearer(req: HttpRequest<unknown>, token: string): HttpRequest<unknown> {
  const sanitized = sanitizeToken(token);
  return sanitized
    ? req.clone({ setHeaders: { Authorization: `Bearer ${sanitized}` } })
    : req;
}

function extractSession(response: RefreshResponse): LoginResponse | null {
  if (response?.status === false) return null;
  const session = response?.value ?? response?.data ?? response;
  const token = session?.accessToken ?? session?.authToken ?? session?.token;
  return sanitizeToken(typeof token === 'string' ? token : '') ? session : null;
}

function refreshSession(http: HttpClient, users: UserService): Observable<RefreshResponse> {
  const refreshToken = users.getCustomerRefreshToken();
  if (!refreshToken) return throwError(() => new Error('No hay refresh token Master.'));

  if (!refreshRequest$) {
    refreshRequest$ = http.post<RefreshResponse>(
      buildApiUrl('auth/refresh-token'),
      { refreshToken }
    ).pipe(
      finalize(() => {
        refreshRequest$ = null;
      }),
      shareReplay({ bufferSize: 1, refCount: false })
    );
  }
  return refreshRequest$;
}

export const masterAuthInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const users = inject(UserService);
  const http = inject(HttpClient);
  const isMasterContext = router.url === '/master' || router.url.startsWith('/master/');
  if (!isMasterContext || !isApiRequest(req.url)) return next(req);

  const authEndpoint = isAuthEndpoint(req.url);
  const forceLogout = () => {
    const returnUrl = router.url.startsWith('/master/login') ? null : safeMasterReturnUrl(router.url);
    users.deleteCustomer();
    void router.navigate(['/master/login'], {
      queryParams: returnUrl ? { returnUrl } : undefined,
    });
  };

  const renewAndRetry = (request: HttpRequest<unknown>, originalError?: unknown) =>
    refreshSession(http, users).pipe(
      switchMap((response) => {
        const session = extractSession(response);
        if (!session) {
          return throwError(() => originalError ?? new Error('Refresh Master inválido.'));
        }
        users.updateCustomerSession(session);
        return next(withBearer(request, users.getCustomerAccessToken() ?? ''));
      }),
      catchError((error) => {
        forceLogout();
        return throwError(() => error);
      })
    );

  const handle = (request: HttpRequest<unknown>) => next(request).pipe(
    catchError((error) => {
      if (Number(error?.status ?? 0) !== 401 || authEndpoint) {
        return throwError(() => error);
      }
      if (!users.getCustomerRefreshToken()) {
        forceLogout();
        return throwError(() => error);
      }
      return renewAndRetry(req, error);
    })
  );

  if (authEndpoint) return next(req);

  const token = users.getCustomerAccessToken();
  if (token) return handle(withBearer(req, token));

  if (users.getCustomerRefreshToken()) {
    return renewAndRetry(req);
  }

  return handle(req);
};
