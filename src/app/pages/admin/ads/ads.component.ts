import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { interval, switchMap, takeWhile, catchError, of, finalize } from 'rxjs';
import { ActivatedRoute } from '@angular/router';
import { AdminAdsService } from '../../../core/admin-api/admin-ads.service';
import {
  AdBanner,
  AdCampaign,
  AdCampaignQuote,
  MAX_BANNERS_PER_CAMPAIGN,
  adStatusClass,
  adStatusLabel,
} from '../../../core/admin-api/admin-ads.models';
import { AdminPaymentsService } from '../../../core/admin-api/admin-payments.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessMembershipContextService } from '../../../core/admin-api/business-membership-context.service';
import { AdminApiErrorHandler } from '../../../core/admin-api/admin-api-error.handler';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-admin-ads',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './ads.component.html',
  styleUrl: './ads.component.scss',
})
export class AdminAdsComponent implements OnInit {
  #ads = inject(AdminAdsService);
  #payments = inject(AdminPaymentsService);
  #session = inject(AdminSessionService);
  #membershipContext = inject(BusinessMembershipContextService);
  #apiErrorHandler = inject(AdminApiErrorHandler);
  #context = inject(BusinessContextService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);
  #route = inject(ActivatedRoute);

  readonly maxBanners = MAX_BANNERS_PER_CAMPAIGN;
  readonly statusLabel = adStatusLabel;
  readonly statusClass = adStatusClass;

  loading = signal(false);
  error = signal('');
  campaigns = signal<AdCampaign[]>([]);
  banners = signal<AdBanner[]>([]);
  quote = signal<AdCampaignQuote | null>(null);
  quoteLoading = signal(false);
  paymentPolling = signal(false);
  pendingPaymentIntentId = signal<number | string | null>(null);

  selectedCampaignId = '';
  selectedBannerId = '';
  campaignPayload: Record<string, unknown> = this.emptyCampaign();
  bannerPayload: Record<string, unknown> = this.emptyBanner();
  segmentation = { cities: '', radiusKm: 10, isFeatured: false };

  isStaff = () => this.#session.isBusinessStaff();
  canCreate = () => this.#membershipContext.canCreateForStaff('ads', !this.isStaff() || this.#session.hasPermission('ads.create'));
  canEdit = () => !this.isStaff() || this.#session.hasPermission('ads.edit');
  canAddBanner = () => this.banners().length < MAX_BANNERS_PER_CAMPAIGN;
  selectedCampaign = () => this.campaigns().find(c => String(c.id) === this.selectedCampaignId) ?? null;

  ngOnInit(): void {
    const businessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#context.activeBusinessId();
    if (businessId) this.#context.setSelectedBusinessId(businessId);
    this.loadCampaigns();
  }

  loadCampaigns(): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId) {
      this.error.set('Selecciona un negocio para gestionar publicidad.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.#ads.getCampaigns(businessId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false || response.success === false) {
          this.error.set(response.msg ?? response.message ?? 'No se pudieron cargar campanas.');
          return;
        }
        this.campaigns.set(this.extractArray(response) as AdCampaign[]);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  saveCampaign(): void {
    this.selectedCampaignId ? this.updateCampaign() : this.createCampaign();
  }

  createCampaign(): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || !this.canCreate()) return;
    this.loading.set(true);
    const payload = this.buildCampaignPayload();
    this.#ads.createCampaign(businessId, payload).subscribe({
      next: response => {
        this.loading.set(false);
        const created = (response.value ?? response.data ?? {}) as AdCampaign;
        this.#alerts.displaySuccess('Campana creada en borrador.');
        if (created.id) {
          this.selectedCampaignId = String(created.id);
          this.loadBanners({ id: created.id });
        }
        this.loadCampaigns();
      },
      error: err => this.fail(err),
    });
  }

  updateCampaign(): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || !this.selectedCampaignId || !this.canEdit()) return;
    this.loading.set(true);
    this.#ads.updateCampaign(businessId, this.selectedCampaignId, this.buildCampaignPayload()).subscribe({
      next: () => this.afterMutation('Campana actualizada.'),
      error: err => this.fail(err),
    });
  }

  editCampaign(campaign: AdCampaign): void {
    this.selectedCampaignId = String(campaign.id ?? '');
    this.campaignPayload = {
      name: campaign.name ?? campaign['name'] ?? '',
      description: campaign.description ?? campaign['description'] ?? '',
      startsAt: this.toDateInput(campaign.startsAt ?? campaign.startDate),
      endsAt: this.toDateInput(campaign.endsAt ?? campaign.endDate),
    };
    this.segmentation = {
      cities: Array.isArray(campaign.cities) ? campaign.cities.join(', ') : String(campaign['cities'] ?? ''),
      radiusKm: Number(campaign.radiusKm ?? campaign['radiusKm'] ?? 10),
      isFeatured: Boolean(campaign.isFeatured ?? campaign['isFeatured']),
    };
    this.quote.set(null);
    this.loadBanners(campaign);
  }

  deleteCampaign(campaign: AdCampaign): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || campaign.id == null || !this.canEdit() || !confirm('Eliminar esta campana?')) return;
    this.loading.set(true);
    this.#ads.deleteCampaign(businessId, campaign.id).subscribe({
      next: () => this.afterMutation('Campana eliminada.'),
      error: err => this.fail(err),
    });
  }

  loadBanners(campaign: AdCampaign): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || campaign.id == null) return;
    this.selectedCampaignId = String(campaign.id);
    this.#ads.getBanners(businessId, campaign.id).subscribe({
      next: response => this.banners.set(this.extractArray(response) as AdBanner[]),
      error: () => this.banners.set([]),
    });
  }

  saveBanner(): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || !this.selectedCampaignId) return;
    if (!this.selectedBannerId && !this.canAddBanner()) {
      this.#alerts.displayError(`Maximo ${MAX_BANNERS_PER_CAMPAIGN} banners por campana.`);
      return;
    }
    const request$ = this.selectedBannerId
      ? this.#ads.updateBanner(businessId, this.selectedCampaignId, this.selectedBannerId, this.bannerPayload)
      : this.#ads.createBanner(businessId, this.selectedCampaignId, this.bannerPayload);
    request$.subscribe({
      next: () => {
        this.#alerts.displaySuccess('Banner guardado.');
        this.bannerPayload = this.emptyBanner();
        this.selectedBannerId = '';
        this.loadBanners({ id: this.selectedCampaignId });
      },
      error: err => this.fail(err),
    });
  }

  editBanner(banner: AdBanner): void {
    this.selectedBannerId = String(banner.id ?? '');
    this.bannerPayload = {
      title: banner.title ?? '',
      imageUrl: banner.imageUrl ?? banner.image ?? '',
      targetUrl: banner.targetUrl ?? banner.url ?? '',
      cta: banner.cta ?? '',
      placement: banner.placement ?? '',
      city: banner.city ?? '',
    };
  }

  deleteBanner(banner: AdBanner): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || !this.selectedCampaignId || banner.id == null || !confirm('Eliminar banner?')) return;
    this.#ads.deleteBanner(businessId, this.selectedCampaignId, banner.id).subscribe({
      next: () => {
        this.#alerts.displaySuccess('Banner eliminado.');
        this.loadBanners({ id: this.selectedCampaignId });
      },
      error: err => this.fail(err),
    });
  }

  loadQuote(): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || !this.selectedCampaignId) return;
    this.quoteLoading.set(true);
    this.#ads.quoteCampaign(businessId, this.selectedCampaignId).pipe(finalize(() => this.quoteLoading.set(false))).subscribe({
      next: response => {
        if (response.status === false) return this.#alerts.displayError(response.msg ?? 'No se pudo cotizar.');
        this.quote.set((response.value ?? response.data ?? null) as AdCampaignQuote | null);
      },
      error: err => this.#alerts.displayError(this.#errors.getErrorMessage(err)),
    });
  }

  payCampaign(): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || !this.selectedCampaignId) return;
    this.loading.set(true);
    this.#ads.createPaymentIntent(businessId, this.selectedCampaignId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) return this.#alerts.displayError(response.msg ?? 'No se pudo crear intencion de pago.');
        const data = (response.value ?? response.data ?? {}) as Record<string, unknown>;
        const checkoutUrl = String(data['checkoutUrl'] ?? '');
        const paymentIntentId = (data['paymentIntentId'] ?? data['id']) as string | number | undefined;
        if (!checkoutUrl) return this.#alerts.displayError('Backend no devolvio checkoutUrl.');
        window.open(checkoutUrl, '_blank', 'noopener,noreferrer');
        if (paymentIntentId !== undefined && paymentIntentId !== null && paymentIntentId !== '') {
          this.startPaymentPolling(paymentIntentId);
        }
      },
      error: err => this.#alerts.displayError(this.#errors.getErrorMessage(err)),
    });
  }

  refreshAfterPayment(): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || !this.selectedCampaignId) return;
    this.loading.set(true);
    this.#ads.publishAfterPayment(businessId, this.selectedCampaignId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) return this.#alerts.displayError(response.msg ?? 'Publicacion pendiente.');
        this.#alerts.displaySuccess('Campana publicada automaticamente tras pago confirmado.');
        this.loadCampaigns();
        if (this.selectedCampaignId) this.loadBanners({ id: this.selectedCampaignId });
      },
      error: err => this.#alerts.displayError(this.#errors.getErrorMessage(err)),
    });
  }

  resetCampaign(): void {
    this.selectedCampaignId = '';
    this.selectedBannerId = '';
    this.campaignPayload = this.emptyCampaign();
    this.bannerPayload = this.emptyBanner();
    this.banners.set([]);
    this.quote.set(null);
    this.segmentation = { cities: '', radiusKm: 10, isFeatured: false };
  }

  formatMoney(value: unknown, currency = 'COP'): string {
    const amount = Number(value ?? 0);
    if (!Number.isFinite(amount)) return '-';
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency }).format(amount);
  }

  formatDate(value: unknown): string {
    if (!value) return '-';
    const date = new Date(String(value));
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('es-CO');
  }

  value(item: Record<string, unknown>, ...keys: string[]): unknown {
    return keys.map(key => item[key]).find(v => v !== undefined && v !== null && v !== '') ?? '-';
  }

  campaignStatus(campaign: AdCampaign): string {
    return String(campaign.status ?? campaign.statusName ?? campaign['approvalStatus'] ?? 'DRAFT');
  }

  canPay(campaign: AdCampaign): boolean {
    const status = this.campaignStatus(campaign).toUpperCase();
    return ['DRAFT', 'PENDING_PAYMENT', 'PAYMENT_FAILED'].includes(status);
  }

  private startPaymentPolling(paymentIntentId: number | string): void {
    this.pendingPaymentIntentId.set(paymentIntentId);
    this.paymentPolling.set(true);
    let attempts = 0;
    interval(4000).pipe(
      takeWhile(() => attempts < 30 && this.paymentPolling()),
      switchMap(() => {
        attempts += 1;
        return this.#payments.getPaymentIntent(paymentIntentId).pipe(catchError(() => of(null)));
      }),
    ).subscribe({
      next: response => {
        if (!response) return;
        const intent = (response.value ?? response.data ?? {}) as Record<string, unknown>;
        const status = String(intent['status'] ?? intent['statusName'] ?? '').toLowerCase();
        if (['approved', 'paid', 'succeeded', 'completed'].includes(status)) {
          this.paymentPolling.set(false);
          this.refreshAfterPayment();
        }
      },
      complete: () => this.paymentPolling.set(false),
    });
  }

  private buildCampaignPayload(): Record<string, unknown> {
    const cities = this.segmentation.cities.split(/[,;]+/).map(c => c.trim()).filter(Boolean);
    return {
      ...this.campaignPayload,
      cities,
      radiusKm: this.segmentation.radiusKm,
      isFeatured: this.segmentation.isFeatured,
    };
  }

  private afterMutation(message: string): void {
    this.loading.set(false);
    this.#alerts.displaySuccess(message);
    this.loadCampaigns();
  }

  private fail(err: unknown): void {
    this.loading.set(false);
    this.#apiErrorHandler.fail(err);
  }

  private extractArray(response: { value?: unknown; data?: unknown }): unknown[] {
    const data = response.value ?? response.data ?? [];
    if (Array.isArray(data)) return data;
    if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown[] }).items)) {
      return (data as { items: unknown[] }).items;
    }
    return [];
  }

  private emptyCampaign(): Record<string, unknown> {
    return { name: '', description: '', startsAt: '', endsAt: '' };
  }

  private emptyBanner(): Record<string, unknown> {
    return { title: '', imageUrl: '', targetUrl: '', cta: '', placement: '', city: '' };
  }

  private toDateInput(value: unknown): string {
    if (!value) return '';
    const date = new Date(String(value));
    if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
    return date.toISOString().slice(0, 10);
  }
}
