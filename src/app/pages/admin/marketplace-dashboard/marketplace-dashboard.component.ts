import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminBusiness } from '../../../core/admin-api/admin-business.models';
import { AdminBusinessesService } from '../../../core/admin-api/admin-businesses.service';
import { MarketplaceDashboard } from '../../../core/admin-api/admin-promotions.models';
import { AdminPromotionsService } from '../../../core/admin-api/admin-promotions.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { CiervoQrDisplayComponent } from '../../../shared/ciervo-qr-display/ciervo-qr-display.component';
import { CiervoQrShareContactsComponent } from '../../../shared/ciervo-qr-share-contacts/ciervo-qr-share-contacts.component';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-marketplace-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    CiervoQrDisplayComponent,
    CiervoQrShareContactsComponent,
  ],
  templateUrl: './marketplace-dashboard.component.html',
  styleUrl: './marketplace-dashboard.component.scss',
})
export class MarketplaceDashboardComponent implements OnInit {
  #api = inject(AdminPromotionsService);
  #businesses = inject(AdminBusinessesService);
  #context = inject(BusinessContextService);
  #session = inject(AdminSessionService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);
  #route = inject(ActivatedRoute);

  loading = signal(false);
  error = signal('');
  dashboard = signal<MarketplaceDashboard | null>(null);
  statistics = signal<MarketplaceDashboard | null>(null);
  business = signal<AdminBusiness | null>(null);
  businessOptions = signal<AdminBusiness[]>([]);
  selectedBusinessId = '';

  isSuperAdmin = () => this.#session.isSuperAdmin();

  promotionsPath = () => {
    const businessId = this.#context.activeBusinessId();
    if (this.#session.isSuperAdmin()) return '/admin/promotions';
    if (this.#session.isBusinessOwner() && businessId) {
      return `/owner/businesses/${businessId}/promotions`;
    }
    if (this.#session.isBusinessStaff()) return '/staff/promotions';
    return '/admin/promotions';
  };

  businessCiervoId = () => {
    const item = this.business();
    return String(item?.ciervoId ?? '').trim();
  };

  businessQrPayload = () => {
    const item = this.business();
    const explicit = String(item?.qrCode ?? '').trim();
    if (explicit) return explicit;
    const id = this.#context.activeBusinessId();
    return id ? `ciervo://business/${id}` : '';
  };

  ngOnInit(): void {
    const businessId =
      this.#route.snapshot.paramMap.get('businessId') ?? this.#context.activeBusinessId();
    if (businessId) {
      this.selectedBusinessId = String(businessId);
      this.#context.setSelectedBusinessId(businessId);
    }
    if (this.isSuperAdmin()) this.loadBusinessOptions();
    this.load();
  }

  onBusinessSelected(businessId: string): void {
    this.selectedBusinessId = businessId;
    if (businessId) this.#context.setSelectedBusinessId(businessId);
    this.load();
  }

  load(): void {
    const businessId = this.#context.activeBusinessId() || this.selectedBusinessId;
    if (!businessId) {
      this.error.set('Selecciona un negocio para ver el marketplace.');
      this.dashboard.set(null);
      this.statistics.set(null);
      this.business.set(null);
      return;
    }
    this.selectedBusinessId = String(businessId);
    this.loading.set(true);
    this.error.set('');
    this.loadBusinessIdentity(businessId);

    this.#api.dashboard(businessId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudo cargar el dashboard.');
          return;
        }
        this.dashboard.set((response.value ?? response.data ?? null) as MarketplaceDashboard | null);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });

    this.#api.statistics(businessId).subscribe({
      next: response => {
        if (response.status === false) return;
        this.statistics.set((response.value ?? response.data ?? null) as MarketplaceDashboard | null);
      },
      error: err => this.#alerts.displayError(this.#errors.getErrorMessage(err)),
    });
  }

  formatMoney(value: unknown): string {
    const amount = Number(value ?? 0);
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP' }).format(amount);
  }

  peakHours(): Array<{ hour?: number; visits?: number }> {
    const raw = this.statistics()?.horariosPico ?? [];
    return Array.isArray(raw) ? (raw as Array<{ hour?: number; visits?: number }>) : [];
  }

  private loadBusinessIdentity(businessId: string | number): void {
    this.#businesses.getBusinessById(businessId).subscribe({
      next: response => {
        const value = (response.value ?? response.data ?? null) as AdminBusiness | null;
        this.business.set(value);
      },
      error: () => this.business.set(null),
    });
  }

  private loadBusinessOptions(): void {
    this.#businesses.getBusinesses().subscribe({
      next: response => {
        const raw = response.value ?? response.data ?? [];
        const list = Array.isArray(raw) ? (raw as AdminBusiness[]) : [];
        this.businessOptions.set(list);
        if (!this.selectedBusinessId && list[0]?.id != null) {
          this.onBusinessSelected(String(list[0].id));
        }
      },
      error: () => this.businessOptions.set([]),
    });
  }
}
