import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { ApiErrorService } from './api-error.service';
import { BusinessMembershipContextService } from './business-membership-context.service';
import { AdminSessionService } from './admin-session.service';
import { AlertService } from '../../services/alert.service';
import { ApiErrorResponse } from './api-response.models';
import { isWebPlanEnforcementDisabled } from './web-commercial.config';

@Injectable({
  providedIn: 'root',
})
export class AdminApiErrorHandler {
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);
  #router = inject(Router);
  #membership = inject(BusinessMembershipContextService);
  #session = inject(AdminSessionService);

  message(error: unknown): string {
    return this.#errors.getErrorMessage(error);
  }

  isPlanLimitError(error: unknown): boolean {
    if (!(error instanceof HttpErrorResponse)) return false;
    const payload = error.error as ApiErrorResponse | null;
    if (!payload || typeof payload !== 'object') return false;
    const value = payload.value;
    const record = value && typeof value === 'object' ? value as Record<string, unknown> : {};
    const code = String(record['code'] ?? payload.msg ?? payload.message ?? '').toUpperCase();
    return code === 'PLAN_LIMIT_REACHED' || error.status === 403 && !!this.#errors.getErrorMessage(error).includes('limite');
  }

  fail(error: unknown): void {
    if (this.isPlanLimitError(error) && !isWebPlanEnforcementDisabled()) {
      const message = this.#errors.getErrorMessage(error);
      const upgradePath = this.#membership.membershipUpgradePath();
      if (upgradePath && this.#session.isBusinessOwner()) {
        this.#alerts.displayErrorWithAction(message, 'Ver planes', () => this.#router.navigateByUrl(upgradePath));
        return;
      }
      this.#alerts.displayError(
        this.#session.isBusinessStaff()
          ? `${message} Solicita al dueño del negocio que mejore el plan.`
          : message,
      );
      return;
    }
    this.#alerts.displayError(this.message(error));
  }
}
