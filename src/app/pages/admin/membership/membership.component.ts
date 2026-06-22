import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import { AdminMembershipsService } from '../../../core/admin-api/admin-memberships.service';
import { MembershipPlan, OwnerMembership } from '../../../core/admin-api/admin-memberships.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-owner-membership',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './membership.component.html',
  styleUrl: './membership.component.scss',
})
export class OwnerMembershipComponent implements OnInit {
  #memberships = inject(AdminMembershipsService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);

  loading = signal(false);
  saving = signal(false);
  error = signal('');
  membership = signal<OwnerMembership | null>(null);
  limits = signal<Record<string, unknown>>({});
  usage = signal<Record<string, unknown>>({});
  features = signal<Record<string, unknown> | string[]>({});
  plans = signal<MembershipPlan[]>([]);
  invoices = signal<unknown[]>([]);
  payments = signal<unknown[]>([]);

  usageRows = computed(() => this.buildUsageRows());
  nearLimitRows = computed(() => this.usageRows().filter(row => this.nearLimit(row)));
  featureRows = computed(() => this.buildFeatureRows());

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      membership: this.#memberships.getMyMembership().pipe(catchError(() => of(null))),
      limits: this.#memberships.getMyLimits().pipe(catchError(() => of(null))),
      usage: this.#memberships.getMyUsage().pipe(catchError(() => of(null))),
      features: this.#memberships.getMyFeatures().pipe(catchError(() => of(null))),
      plans: this.#memberships.getPlans().pipe(catchError(() => of(null))),
      invoices: this.#memberships.getInvoices().pipe(catchError(() => of(null))),
      payments: this.#memberships.getPayments().pipe(catchError(() => of(null))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe(({ membership, limits, usage, features, plans, invoices, payments }) => {
        this.membership.set((membership?.value ?? membership?.data ?? null) as OwnerMembership | null);
        this.limits.set(this.asRecord(limits?.value ?? limits?.data ?? this.membership()?.limits));
        this.usage.set(this.asRecord(usage?.value ?? usage?.data ?? this.membership()?.usage));
        this.features.set((features?.value ?? features?.data ?? this.membership()?.features ?? {}) as Record<string, unknown> | string[]);
        this.plans.set(this.extractArray(plans?.value ?? plans?.data) as MembershipPlan[]);
        this.invoices.set(this.extractArray(invoices?.value ?? invoices?.data));
        this.payments.set(this.extractArray(payments?.value ?? payments?.data));
        if (!this.membership()) this.error.set('No fue posible cargar tu membresia actual.');
      });
  }

  changePlan(plan: MembershipPlan): void {
    const code = this.planCode(plan);
    if (!code || code === this.currentPlanCode()) return;
    if (!confirm(`Cambiar al plan ${this.planName(plan)}. El cobro recurrente aun no esta activo.`)) return;
    this.saving.set(true);
    this.#memberships.changePlan(code)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: response => {
          if (response.status === false || response.success === false) {
            this.#alerts.displayError(response.msg ?? response.message ?? 'No se pudo cambiar el plan.');
            return;
          }
          this.#alerts.displaySuccess('Plan actualizado.');
          this.load();
        },
        error: error => this.#alerts.displayError(this.#errors.getErrorMessage(error)),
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

  membershipPlanLabel(): string {
    const membership = this.membership();
    return String(membership?.planName ?? membership?.planCode ?? membership?.overridePlanCode ?? 'Free');
  }

  dateText(value: unknown): string {
    if (!value) return '-';
    const date = new Date(String(value));
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString();
  }

  percent(row: { current: number; limit: number | null }): number {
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

  private buildUsageRows(): Array<{ key: string; label: string; current: number; limit: number | null }> {
    const usage = this.usage();
    const limits = this.limits();
    const keys = Array.from(new Set([...Object.keys(usage), ...Object.keys(limits)]));
    return keys
      .filter(key => this.toNumber(usage[key]) !== null || this.toNumber(limits[key]) !== null)
      .map(key => ({
        key,
        label: this.label(key),
        current: this.toNumber(usage[key]) ?? 0,
        limit: this.toNumber(limits[key]),
      }));
  }

  private buildFeatureRows(): Array<{ key: string; value: unknown }> {
    const features = this.features();
    if (Array.isArray(features)) return features.map(value => ({ key: String(value), value: true }));
    return Object.entries(features).map(([key, value]) => ({ key, value }));
  }

  private asRecord(value: unknown): Record<string, unknown> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return value as Record<string, unknown>;
  }

  private extractArray(value: unknown): unknown[] {
    if (Array.isArray(value)) return value;
    if (value && typeof value === 'object' && Array.isArray((value as { items?: unknown[] }).items)) return (value as { items: unknown[] }).items;
    return [];
  }

  private toNumber(value: unknown): number | null {
    if (value === undefined || value === null || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private label(key: string): string {
    const labels: Record<string, string> = {
      'businesses.max': 'Negocios',
      'services.active': 'Servicios activos',
      'products.active': 'Productos activos',
      'events.active': 'Eventos activos',
      'promotions.active': 'Promociones activas',
      'discounts.active': 'Descuentos activos',
      'branches.max': 'Sucursales',
      'staff.max': 'Personal',
      'reservations.monthly': 'Reservas del mes',
      'bookings.monthly': 'Reservas del mes',
      'images.max': 'Imagenes',
      'ads.active': 'Campanas',
      'giftcards.active': 'Gift cards',
      'rewards.active': 'Recompensas',
      'coupons.active': 'Cupones',
    };
    return labels[key] ?? key.replace(/[._-]+/g, ' ');
  }
}
