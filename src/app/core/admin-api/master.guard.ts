import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserService } from '../../services/user.service';
import { movieReservationReturnUrl, safeMasterReturnUrl } from './master-navigation.util';

export const masterGuard: CanActivateFn = (_route, state) => {
  const users = inject(UserService);
  const router = inject(Router);
  if (users.isClientUserLoggedIn() || users.validateCustomerToken()) return true;
  const returnUrl = safeMasterReturnUrl(state.url) ?? movieReservationReturnUrl(state.url);
  return router.createUrlTree(['/master/login'], {
    queryParams: returnUrl ? { returnUrl } : undefined,
  });
};
