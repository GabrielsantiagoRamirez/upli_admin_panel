import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminBonusesService } from '../../../core/admin-api/admin-bonuses.service';
import {
  BONUS_STATUSES,
  BONUS_TYPES,
  Bonus,
  BonusAnalytics,
  BonusPayload,
  bonusStatusLabel,
  bonusTypeLabel,
} from '../../../core/admin-api/admin-bonuses.models';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessMembershipContextService } from '../../../core/admin-api/business-membership-context.service';
import { AdminApiErrorHandler } from '../../../core/admin-api/admin-api-error.handler';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-bonuses',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './bonuses.component.html',
  styleUrl: './bonuses.component.scss',
})
export class BonusesComponent implements OnInit {
  #api = inject(AdminBonusesService);
  #session = inject(AdminSessionService);
  #membershipContext = inject(BusinessMembershipContextService);
  #apiErrorHandler = inject(AdminApiErrorHandler);
  #context = inject(BusinessContextService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);
  #route = inject(ActivatedRoute);

  readonly types = BONUS_TYPES;
  readonly statuses = BONUS_STATUSES;
  readonly typeLabel = bonusTypeLabel;
  readonly statusLabel = bonusStatusLabel;

  loading = signal(false);
  error = signal('');
  items = signal<Bonus[]>([]);
  analytics = signal<BonusAnalytics | null>(null);
  selectedId = signal<string>('');

  form: BonusPayload = this.emptyForm();
  paymentMethodsInput = '';

  isStaff = () => this.#session.isBusinessStaff();
  canCreate = () => this.#membershipContext.canCreateForStaff('bonuses', !this.isStaff() || this.#session.hasPermission('bonuses.create') || this.#session.hasPermission('promotions.create'));
  canEdit = () => !this.isStaff() || this.#session.hasPermission('bonuses.edit') || this.#session.hasPermission('promotions.edit');

  ngOnInit(): void {
    const businessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#context.activeBusinessId();
    if (businessId) this.#context.setSelectedBusinessId(businessId);
    this.load();
  }

  load(): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId) {
      this.error.set('Selecciona un negocio para gestionar bonos.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.#api.listBusinessBonuses(businessId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudieron cargar bonos.');
          return;
        }
        const data = response.value ?? response.data ?? [];
        this.items.set(Array.isArray(data) ? data : []);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  save(): void {
    if (!this.validateForm()) return;
    this.selectedId() ? this.update() : this.create();
  }

  create(): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || !this.canCreate()) return;
    this.loading.set(true);
    this.#api.createBonus(businessId, this.buildPayload()).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: () => {
        this.#alerts.displaySuccess('Bono creado.');
        this.resetForm();
        this.load();
      },
      error: err => this.#apiErrorHandler.fail(err),
    });
  }

  update(): void {
    const businessId = this.#context.activeBusinessId();
    const id = this.selectedId();
    if (!businessId || !id || !this.canEdit()) return;
    this.loading.set(true);
    this.#api.updateBonus(businessId, id, this.buildPayload()).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: () => {
        this.#alerts.displaySuccess('Bono actualizado.');
        this.resetForm();
        this.load();
      },
      error: err => this.#apiErrorHandler.fail(err),
    });
  }

  edit(item: Bonus): void {
    this.selectedId.set(String(item.id ?? ''));
    this.form = {
      title: String(item.title ?? ''),
      description: String(item.description ?? ''),
      type: String(item.type ?? 'DISCOUNT'),
      discountType: String(item.discountType ?? 'PERCENT'),
      discountValue: Number(item.discountValue ?? 0),
      minPurchaseAmount: Number(item.minPurchaseAmount ?? 0),
      maxDiscountAmount: Number(item.maxDiscountAmount ?? 0),
      startDate: this.toDateInput(item.startDate),
      endDate: this.toDateInput(item.endDate),
      totalQuantity: Number(item.totalQuantity ?? 0),
      perUserLimit: Number(item.perUserLimit ?? 1),
      country: String(item.country ?? ''),
      city: String(item.city ?? ''),
      zone: String(item.zone ?? ''),
    };
    this.paymentMethodsInput = Array.isArray(item.paymentMethods) ? item.paymentMethods.join(', ') : '';
    this.analytics.set(null);
  }

  activate(item: Bonus): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || item.id == null) return;
    this.#api.activateBonus(businessId, item.id).subscribe({
      next: () => { this.#alerts.displaySuccess('Bono activado.'); this.load(); },
      error: err => this.#apiErrorHandler.fail(err),
    });
  }

  pause(item: Bonus): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || item.id == null) return;
    this.#api.pauseBonus(businessId, item.id).subscribe({
      next: () => { this.#alerts.displaySuccess('Bono pausado.'); this.load(); },
      error: err => this.#apiErrorHandler.fail(err),
    });
  }

  remove(item: Bonus): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || item.id == null || !confirm('Eliminar bono?')) return;
    this.#api.deleteBonus(businessId, item.id).subscribe({
      next: () => { this.#alerts.displaySuccess('Bono eliminado.'); this.load(); },
      error: err => this.#apiErrorHandler.fail(err),
    });
  }

  loadAnalytics(item: Bonus): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || item.id == null) return;
    this.#api.getBonusAnalytics(businessId, item.id).subscribe({
      next: response => this.analytics.set((response.value ?? response.data ?? null) as BonusAnalytics | null),
      error: err => this.#apiErrorHandler.fail(err),
    });
  }

  resetForm(): void {
    this.selectedId.set('');
    this.form = this.emptyForm();
    this.paymentMethodsInput = '';
    this.analytics.set(null);
  }

  formatDate(value: unknown): string {
    if (!value) return '-';
    const date = new Date(String(value));
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('es-CO');
  }

  private validateForm(): boolean {
    if (!this.form.title.trim()) {
      this.#alerts.displayError('El titulo es obligatorio.');
      return false;
    }
    if (!this.form.type) {
      this.#alerts.displayError('Selecciona un tipo de bono.');
      return false;
    }
    if (this.form.startDate && this.form.endDate && this.form.startDate > this.form.endDate) {
      this.#alerts.displayError('La fecha de inicio debe ser anterior a la de fin.');
      return false;
    }
    if ((this.form.totalQuantity ?? 0) < 0 || (this.form.perUserLimit ?? 0) < 1) {
      this.#alerts.displayError('Cantidades invalidas.');
      return false;
    }
    if ((this.form.discountValue ?? 0) < 0 || (this.form.minPurchaseAmount ?? 0) < 0) {
      this.#alerts.displayError('Montos invalidos.');
      return false;
    }
    return true;
  }

  private buildPayload(): BonusPayload {
    return {
      ...this.form,
      paymentMethods: this.paymentMethodsInput.split(/[,;]+/).map(v => v.trim()).filter(Boolean),
    };
  }

  private emptyForm(): BonusPayload {
    return {
      title: '',
      description: '',
      type: 'DISCOUNT',
      discountType: 'PERCENT',
      discountValue: 0,
      minPurchaseAmount: 0,
      maxDiscountAmount: 0,
      startDate: '',
      endDate: '',
      totalQuantity: 100,
      perUserLimit: 1,
      country: 'CO',
      city: '',
      zone: '',
    };
  }

  private toDateInput(value: unknown): string {
    if (!value) return '';
    const date = new Date(String(value));
    if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
    return date.toISOString().slice(0, 10);
  }
}
