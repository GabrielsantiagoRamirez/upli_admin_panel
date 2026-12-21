import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin, interval, of, Subscription } from 'rxjs';
import { catchError, finalize, switchMap, takeWhile } from 'rxjs/operators';
import { AdminMembershipsService } from '../../../core/admin-api/admin-memberships.service';
import { BusinessMembershipContextService } from '../../../core/admin-api/business-membership-context.service';
import { AdminApiErrorHandler } from '../../../core/admin-api/admin-api-error.handler';
import { MembershipPlan, OwnerMembership } from '../../../core/admin-api/admin-memberships.models';
import { AdminPaymentsService } from '../../../core/admin-api/admin-payments.service';
import { PaymentIntent } from '../../../core/admin-api/admin-payments.models';
import { paymentStatusClass, paymentStatusLabel } from '../../../core/admin-api/payment-status.util';
import { AlertService } from '../../../services/alert.service';
import { isWebPlanEnforcementDisabled } from '../../../core/admin-api/web-commercial.config';

@Component({
  selector: 'app-owner-membership',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './membership.component.html',
  styleUrl: './membership.component.scss',
})
export class OwnerMembershipComponent implements OnInit, OnDestroy {
  #memberships = inject(AdminMembershipsService);
  #membershipContext = inject(BusinessMembershipContextService);
  #payments = inject(AdminPaymentsService);
  #apiErrors = inject(AdminApiErrorHandler);
  #alerts = inject(AlertService);

  loading = signal(false);
  checkoutLoading = signal(false);
  error = signal('');
  membership = signal<OwnerMembership | null>(null);
  limits = signal<Record<string, unknown>>({});
  usage = signal<Record<string, unknown>>({});
  features = signal<Record<string, unknown> | string[]>({});
  plans = signal<MembershipPlan[]>([]);
  invoices = signal<unknown[]>([]);
  payments = signal<unknown[]>([]);
  pendingCheckout = signal<PaymentIntent | null>(null);

  paymentStatusLabel = paymentStatusLabel;
  paymentStatusClass = paymentStatusClass;

  #pollSub?: Subscription;

  usageRows = computed(() => this.#membershipContext.usageRows());
  nearLimitRows = computed(() => this.usageRows().filter(row => row.limit && row.limit > 0 && row.current / row.limit >= 0.8));
  planFeatureRows = computed(() => this.#membershipContext.planFeatureRows());
  paidPublishFeatureRows = computed(() => this.#membershipContext.paidPublishFeatureRows());
  webPlansDisabled = () => isWebPlanEnforcementDisabled();

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.#pollSub?.unsubscribe();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    const membershipData$ = this.#membershipContext.refresh();
    forkJoin({
      context: membershipData$,
      plans: this.#memberships.getPublicPlans('business').pipe(catchError(() => of(null))),
      invoices: this.#memberships.getInvoices().pipe(catchError(() => of(null))),
      payments: this.#memberships.getPayments().pipe(catchError(() => of(null))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe(({ plans, invoices, payments }) => {
        this.membership.set(this.#membershipContext.membership());
        this.limits.set(this.#membershipContext.limits());
        this.usage.set(this.#membershipContext.usage());
        this.features.set(this.#membershipContext.features());
        const allPlans = this.extractArray(plans?.value ?? plans?.data) as MembershipPlan[];
        this.plans.set(allPlans.filter(plan => String(plan.audience ?? 'business').toLowerCase() === 'business'));
        this.invoices.set(this.extractArray(invoices?.value ?? invoices?.data));
        this.payments.set(this.extractArray(payments?.value ?? payments?.data));
        if (!this.membership()) this.error.set('No fue posible cargar tu membresía actual.');
      });
  }

  subscribeToPlan(plan: MembershipPlan): void {
    if (isWebPlanEnforcementDisabled()) {
      this.#alerts.displayError('Los planes mensuales no estan disponibles en la web. Todas las funcionalidades estan incluidas.');
      return;
    }
    const planId = this.planNumericId(plan);
    if (!planId) {
      this.#alerts.displayError('Plan sin ID válido.');
      return;
    }
    if (this.isCurrentPlan(plan)) return;
    if (plan.requiresCustomQuote) {
      this.#alerts.displayError('Este plan requiere cotizacion enterprise. Contacta soporte@ciervo.club.');
      return;
    }
    if (plan.supportsCheckout === false) {
      this.#alerts.displayError('Este plan no admite checkout en línea.');
      return;
    }

    this.checkoutLoading.set(true);
    this.#memberships
      .createSubscribeIntent({
        membershipPlanId: planId,
        idempotencyKey: crypto.randomUUID(),
      })
      .pipe(finalize(() => this.checkoutLoading.set(false)))
      .subscribe({
        next: response => {
          if (response.status === false || response.success === false) {
            this.#alerts.displayError(response.msg ?? response.message ?? 'No se pudo iniciar el checkout.');
            return;
          }
          const data = (response.value ?? response.data ?? {}) as Record<string, unknown>;
          const checkoutUrl = String(data['checkoutUrl'] ?? '');
          const paymentIntentId = Number(data['paymentIntentId'] ?? 0);
          if (!checkoutUrl) {
            this.#alerts.displayError('El backend no devolvió checkoutUrl.');
            return;
          }
          window.open(checkoutUrl, '_blank', 'noopener,noreferrer');
          if (paymentIntentId) this.startPolling(paymentIntentId);
          this.#alerts.displaySuccess('Checkout abierto. Te avisaremos cuando se confirme el pago.');
        },
        error: error => this.#apiErrors.fail(error),
      });
  }

  currentPlanCode(): string {
    const membership = this.membership();
    return String(membership?.planCode ?? membership?.overridePlanCode ?? '').toLowerCase();
  }

  planCode(plan: MembershipPlan): string {
    return String(plan.code ?? plan.planId ?? plan.id ?? '').toLowerCase();
  }

  planName(plan: MembershipPlan): string {
    return String(plan.name ?? plan.code ?? plan.planId ?? 'Plan');
  }

  planNumericId(plan: MembershipPlan): number | null {
    const raw = plan.id ?? plan.planId;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  isCurrentPlan(plan: MembershipPlan): boolean {
    return this.planCode(plan) === this.currentPlanCode();
  }

  planPriceLabel(plan: MembershipPlan): string {
    const usd = plan.priceUsd;
    const local = plan.estimatedLocalPrice;
    const localCurrency = plan.estimatedLocalCurrency ?? plan.billingCurrency ?? '';
    if (usd !== undefined && usd !== null) {
      const localPart =
        local !== undefined && local !== null && localCurrency
          ? ` · estimado ${local} ${localCurrency}`
          : '';
      return `USD ${usd}${localPart}`;
    }
    return '-';
  }

  planBenefits(plan: MembershipPlan): string[] {
    return Array.isArray(plan.benefits) ? plan.benefits : [];
  }

  planLimitsEntries(plan: MembershipPlan): Array<{ key: string; value: unknown }> {
    if (!plan.limits || typeof plan.limits !== 'object') return [];
    return Object.entries(plan.limits).map(([key, value]) => ({ key, value }));
  }

  membershipPlanLabel(): string {
    const membership = this.membership();
    return String(membership?.planName ?? membership?.planCode ?? membership?.overridePlanCode ?? 'Free');
  }

  dateText(value: unknown): string {
    if (!value) return '-';
    const date = new Date(String(value));
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString();
  }

  percent(row: { current: number; limit: number | null; percent?: number }): number {
    if (row.percent !== undefined) return row.percent;
    if (!row.limit || row.limit <= 0) return 0;
    return Math.min(100, Math.round((row.current / row.limit) * 100));
  }

  nearLimit(row: { current: number; limit: number | null }): boolean {
    return !!row.limit && row.limit > 0 && row.current / row.limit >= 0.8;
  }

  valueText(value: unknown): string {
    if (value === undefined || value === null || value === '') return '-';
    if (typeof value === 'boolean') return value ? 'Incluido' : 'No incluido';
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
  }

  private startPolling(paymentIntentId: number): void {
    this.#pollSub?.unsubscribe();
    let attempts = 0;
    this.#pollSub = interval(3000)
      .pipe(
        switchMap(() => {
          attempts += 1;
          if (attempts > 40) return of(null);
          return this.#payments.getPaymentIntent(paymentIntentId).pipe(catchError(() => of(null)));
        }),
        takeWhile(response => {
          if (attempts > 40) return false;
          if (!response) return true;
          const intent = (response.value ?? response.data ?? null) as PaymentIntent | null;
          if (!intent) return true;
          this.pendingCheckout.set(intent);
          const status = String(intent.status ?? '').toLowerCase();
          if (status === 'approved') {
            this.pendingCheckout.set(null);
            this.#alerts.displaySuccess('Pago aprobado. Membresía actualizada.');
            this.#membershipContext.refresh().subscribe(() => this.load());
            return false;
          }
          if (['rejected', 'cancelled', 'expired'].includes(status)) {
            this.#alerts.displayError(`Pago ${paymentStatusLabel(status)}.`);
            return false;
          }
          return true;
        }, true)
      )
      .subscribe();
  }

  private extractArray(value: unknown): unknown[] {
    if (Array.isArray(value)) return value;
    if (value && typeof value === 'object' && Array.isArray((value as { items?: unknown[] }).items)) return (value as { items: unknown[] }).items;
    return [];
  }
}
