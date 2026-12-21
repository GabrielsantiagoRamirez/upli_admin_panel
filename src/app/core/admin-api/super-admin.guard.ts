import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AdminSessionService } from './admin-session.service';

export const superAdminGuard: CanActivateFn = () => {
  const sessionService = inject(AdminSessionService);
  const router = inject(Router);

  if (sessionService.isSuperAdmin()) {
    return true;
  }

  if (sessionService.isBusinessOwner()) return router.createUrlTree(['/owner/dashboard']);
  if (sessionService.isBusinessStaff()) return router.createUrlTree(['/staff']);
  return router.createUrlTree(['/login']);
};

export const businessOwnerGuard: CanActivateFn = () => {
  const sessionService = inject(AdminSessionService);
  const router = inject(Router);

  if (sessionService.isBusinessOwner()) {
    return true;
  }

  if (sessionService.isSuperAdmin()) return router.createUrlTree(['/admin/dashboard']);
  if (sessionService.isBusinessStaff()) return router.createUrlTree(['/staff']);
  return router.createUrlTree(['/login']);
};

export const businessStaffGuard: CanActivateFn = () => {
  const sessionService = inject(AdminSessionService);
  const router = inject(Router);

  if (sessionService.isBusinessStaff()) {
    return true;
  }

  if (sessionService.isSuperAdmin()) return router.createUrlTree(['/admin/dashboard']);
  if (sessionService.isBusinessOwner()) return router.createUrlTree(['/owner/dashboard']);
  return router.createUrlTree(['/login']);
};

export const staffPermissionGuard = (...permissions: string[]): CanActivateFn => () => {
  const sessionService = inject(AdminSessionService);
  const router = inject(Router);

  if (sessionService.isBusinessStaff() && permissions.some(permission => sessionService.hasPermission(permission))) {
    return true;
  }

  if (sessionService.isBusinessStaff()) return router.createUrlTree(['/staff']);
  if (sessionService.isSuperAdmin()) return router.createUrlTree(['/admin/dashboard']);
  if (sessionService.isBusinessOwner()) return router.createUrlTree(['/owner/dashboard']);
  return router.createUrlTree(['/login']);
};
