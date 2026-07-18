import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { UserService } from '../../services/user.service';
import { safeMasterReturnUrl } from './master-navigation.util';

function isApiRequest(url: string): boolean {
  const apiRoot = environment.apiUrl.trim().replace(/\/+$/, '').replace(/\/api$/i, '');
  return url.startsWith(apiRoot) || url.startsWith('/api/');
}

function sanitizeToken(token: string): string {
  return token.replace(/[\r\n]+/g, '').trim();
}

export const masterAuthInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const users = inject(UserService);
  const isMasterContext = router.url === '/master' || router.url.startsWith('/master/');
  if (!isMasterContext || !isApiRequest(req.url)) return next(req);

  let token = users.customer().authToken;
  if (!token && users.validateCustomerToken()) token = users.customer().authToken;
  const sanitized = sanitizeToken(token ?? '');
  const request = sanitized && !/\/Login\/ClientLogin$/i.test(req.url)
    ? req.clone({ setHeaders: { Authorization: `Bearer ${sanitized}` } })
    : req;

  return next(request).pipe(
    catchError((error) => {
      if (Number(error?.status ?? 0) === 401 && !/\/Login\/ClientLogin$/i.test(req.url)) {
        const returnUrl = router.url.startsWith('/master/login') ? null : safeMasterReturnUrl(router.url);
        users.deleteCustomer();
        void router.navigate(['/master/login'], { queryParams: returnUrl ? { returnUrl } : undefined });
      }
      return throwError(() => error);
    })
  );
};
