import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import { AdminMembershipsService } from '../../../core/admin-api/admin-memberships.service';
import { MembershipPlan, OwnerMembership } from '../../../core/admin-api/admin-memberships.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-admin-memberships',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './memberships-admin.component.html',
  styleUrl: './memberships-admin.component.scss',
})
export class AdminMembershipsComponent implements OnInit {
  #api = inject(AdminMembershipsService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);

  activeTab = signal<'plans' | 'owners'>('plans');
  loading = signal(false);
  saving = signal(false);
  error = signal('');
  plans = signal<MembershipPlan[]>([]);
  memberships = signal<OwnerMembership[]>([]);
  selectedOwner = signal<OwnerMembership | null>(null);

  planPayload: MembershipPlan = this.emptyPlan();
  selectedPlanId = '';
  limitsJson = '{}';
  featuresJson = '{}';
  ownerQuery = '';
  overridePayload = { planCode: 'silver', reason: '', expiresAt: '' };
  trialPayload = { planCode: 'silver', days: 14, reason: '' };

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    forkJoin({
      plans: this.#api.getAdminMembershipPlans().pipe(catchError(() => of(null))),
      memberships: this.#api.getBusinessMemberships().pipe(catchError(() => of(null))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe(({ plans, memberships }) => {
        this.plans.set(this.extractArray(plans?.value ?? plans?.data) as MembershipPlan[]);
        this.memberships.set(this.extractArray(memberships?.value ?? memberships?.data) as OwnerMembership[]);
      });
  }

  filteredMemberships(): OwnerMembership[] {
    const query = this.ownerQuery.trim().toLowerCase();
    if (!query) return this.memberships();
    return this.memberships().filter(item => [
      item.ownerId,
      item.ownerEmail,
      item.ownerName,
      item.businessName,
      item.planCode,
      item.planName,
      item.status,
    ].some(value => String(value ?? '').toLowerCase().includes(query)));
  }

  editPlan(plan: MembershipPlan): void {
    this.selectedPlanId = String(plan.id ?? plan.planId ?? '');
    this.planPayload = { ...plan };
    this.limitsJson = JSON.stringify(plan.limits ?? {}, null, 2);
    this.featuresJson = JSON.stringify(plan.features ?? {}, null, 2);
  }

  savePlan(): void {
    this.saving.set(true);
    const request$ = this.selectedPlanId
      ? this.#api.updatePlan(this.selectedPlanId, this.planPayload)
      : this.#api.createPlan(this.planPayload);
    request$.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => {
        if (response.status === false || response.success === false) return this.#alerts.displayError(response.msg ?? response.message ?? 'No se pudo guardar el plan.');
        this.#alerts.displaySuccess('Plan guardado.');
        this.resetPlan();
        this.load();
      },
      error: error => this.#alerts.displayError(this.#errors.getErrorMessage(error)),
    });
  }

  saveLimits(): void {
    if (!this.selectedPlanId) return;
    let limits: Record<string, unknown>;
    try {
      limits = JSON.parse(this.limitsJson || '{}') as Record<string, unknown>;
    } catch {
      this.#alerts.displayError('JSON de limites invalido.');
      return;
    }
    this.saving.set(true);
    this.#api.updatePlanLimits(this.selectedPlanId, limits).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => {
        if (response.status === false || response.success === false) return this.#alerts.displayError(response.msg ?? response.message ?? 'No se pudieron guardar los limites.');
        this.#alerts.displaySuccess('Limites actualizados.');
        this.load();
      },
      error: error => this.#alerts.displayError(this.#errors.getErrorMessage(error)),
    });
  }

  saveFeatures(): void {
    if (!this.selectedPlanId) return;
    let features: Record<string, unknown> | string[];
    try {
      features = JSON.parse(this.featuresJson || '{}') as Record<string, unknown> | string[];
    } catch {
      this.#alerts.displayError('JSON de features invalido.');
      return;
    }
    this.saving.set(true);
    this.#api.updatePlanFeatures(this.selectedPlanId, features).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => {
        if (response.status === false || response.success === false) return this.#alerts.displayError(response.msg ?? response.message ?? 'No se pudieron guardar los features.');
        this.#alerts.displaySuccess('Features actualizados.');
        this.load();
      },
      error: error => this.#alerts.displayError(this.#errors.getErrorMessage(error)),
    });
  }

  openOwner(item: OwnerMembership): void {
    const ownerId = item.ownerId ?? item.id;
    if (!ownerId) return;
    this.loading.set(true);
    this.#api.getBusinessMembership(ownerId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false || response.success === false) return this.#alerts.displayError(response.msg ?? response.message ?? 'No se pudo cargar la membresia.');
        this.selectedOwner.set((response.value ?? response.data ?? item) as OwnerMembership);
      },
      error: error => this.#alerts.displayError(this.#errors.getErrorMessage(error)),
    });
  }

  overrideOwner(): void {
    const owner = this.selectedOwner();
    const ownerId = owner?.ownerId ?? owner?.id;
    if (!ownerId) return;
    this.saving.set(true);
    this.#api.overrideMembership(ownerId, {
      planCode: this.overridePayload.planCode,
      reason: this.overridePayload.reason,
      expiresAt: this.overridePayload.expiresAt || null,
    }).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => this.afterOwnerAction(response, 'Override aplicado.'),
      error: error => this.#alerts.displayError(this.#errors.getErrorMessage(error)),
    });
  }

  grantTrial(): void {
    const owner = this.selectedOwner();
    const ownerId = owner?.ownerId ?? owner?.id;
    if (!ownerId) return;
    this.saving.set(true);
    this.#api.grantTrial(ownerId, {
      planCode: this.trialPayload.planCode,
      days: Number(this.trialPayload.days),
      reason: this.trialPayload.reason,
    }).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => this.afterOwnerAction(response, 'Trial otorgado.'),
      error: error => this.#alerts.displayError(this.#errors.getErrorMessage(error)),
    });
  }

  resetPlan(): void {
    this.selectedPlanId = '';
    this.planPayload = this.emptyPlan();
    this.limitsJson = '{}';
    this.featuresJson = '{}';
  }

  field(item: unknown, ...keys: string[]): unknown {
    if (!item || typeof item !== 'object') return '-';
    const record = item as Record<string, unknown>;
    return keys.map(key => record[key]).find(value => value !== undefined && value !== null && value !== '') ?? '-';
  }

  dateText(value: unknown): string {
    if (!value) return '-';
    const date = new Date(String(value));
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString();
  }

  private afterOwnerAction(response: { status?: boolean; success?: boolean; msg?: string; message?: string; value?: unknown; data?: unknown }, message: string): void {
    if (response.status === false || response.success === false) {
      this.#alerts.displayError(response.msg ?? response.message ?? 'No se pudo completar la accion.');
      return;
    }
    this.#alerts.displaySuccess(message);
    this.selectedOwner.set((response.value ?? response.data ?? this.selectedOwner()) as OwnerMembership);
    this.load();
  }

  private emptyPlan(): MembershipPlan {
    return { code: '', name: '', description: '', billingPeriod: 'monthly', price: 0, currency: 'COP', isActive: true };
  }

  private extractArray(value: unknown): unknown[] {
    if (Array.isArray(value)) return value;
    if (value && typeof value === 'object' && Array.isArray((value as { items?: unknown[] }).items)) return (value as { items: unknown[] }).items;
    return [];
  }
}
