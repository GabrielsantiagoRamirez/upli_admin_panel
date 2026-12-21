import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { environment } from '../../../environments/environment';

export const moveOnboardingFeatureGuard: CanActivateFn = () => {
  if (environment.features.moveDriverOnboardingV2) return true;
  return inject(Router).createUrlTree(['/admin/move/drivers'], {
    queryParams: { onboardingV2: 'disabled' },
  });
};
