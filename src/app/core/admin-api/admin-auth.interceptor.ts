import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AdminSessionService } from './admin-session.service';

export const adminAuthInterceptor: HttpInterceptorFn = (req, next) => {
  const sessionService = inject(AdminSessionService);
  const token = sessionService.getToken();

  if (!token) {
    return next(req);
  }

  const isAuthLogin = /\/auth\/(admin|business)\/login$/i.test(req.url);
  if (isAuthLogin) {
    return next(req);
  }

  return next(
    req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    })
  );
};
