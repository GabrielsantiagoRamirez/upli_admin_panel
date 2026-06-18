import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AdminAdsService } from '../../../core/admin-api/admin-ads.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';
import { AdBanner, AdCampaign } from '../../../core/admin-api/admin-ads.models';

@Component({
  selector: 'app-admin-ads',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './ads.component.html',
  styleUrl: './ads.component.scss',
})
export class AdminAdsComponent implements OnInit {
  #adsService = inject(AdminAdsService);
  #sessionService = inject(AdminSessionService);
  #businessContext = inject(BusinessContextService);
  #apiErrorService = inject(ApiErrorService);
  #alertService = inject(AlertService);
  #route = inject(ActivatedRoute);

  loading = signal(false);
  error = signal('');
  campaigns = signal<AdCampaign[]>([]);
  banners = signal<AdBanner[]>([]);
  selectedCampaignId = '';
  selectedBannerId = '';
  campaignPayload: Record<string, unknown> = this.emptyCampaign();
  bannerPayload: Record<string, unknown> = this.emptyBanner();

  isSuperAdmin = () => this.#sessionService.isSuperAdmin();
  isStaff = () => this.#sessionService.isBusinessStaff();
  canCreate = () => !this.isStaff() || this.#sessionService.hasPermission('ads.create');
  canEdit = () => !this.isStaff() || this.#sessionService.hasPermission('ads.edit');

  ngOnInit(): void {
    const businessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#businessContext.activeBusinessId();
    if (!this.isSuperAdmin() && businessId) this.#businessContext.setSelectedBusinessId(businessId);
    this.loadCampaigns();
  }

  loadCampaigns(): void {
    const businessId = this.#businessContext.activeBusinessId();
    if (!this.isSuperAdmin() && !businessId) {
      this.error.set('Selecciona un negocio para gestionar ads.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    const request$ = this.isSuperAdmin()
      ? this.#adsService.getGlobalAds()
      : this.#adsService.getCampaigns(businessId);

    request$.subscribe({
      next: (response) => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.error.set(response.message ?? response.msg ?? 'No hay campanas para mostrar.');
          return;
        }
        this.campaigns.set(this.extractArray(response) as AdCampaign[]);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  saveCampaign(): void {
    this.selectedCampaignId ? this.updateCampaign() : this.createCampaign();
  }

  createCampaign(): void {
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId || !this.canCreate()) return;
    this.loading.set(true);
    this.#adsService.createCampaign(businessId, this.campaignPayload).subscribe({
      next: () => this.afterMutation('Campana guardada. Queda pendiente de aprobacion.'),
      error: (err) => this.fail(err),
    });
  }

  updateCampaign(): void {
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId || !this.selectedCampaignId || !this.canEdit()) return;
    this.loading.set(true);
    this.#adsService.updateCampaign(businessId, this.selectedCampaignId, this.campaignPayload).subscribe({
      next: () => this.afterMutation('Campana actualizada.'),
      error: (err) => this.fail(err),
    });
  }

  editCampaign(campaign: AdCampaign): void {
    this.selectedCampaignId = String(campaign.id ?? '');
    this.campaignPayload = {
      name: campaign['name'] ?? '',
      description: campaign['description'] ?? '',
      startsAt: this.toDateInput(campaign['startsAt'] ?? campaign['startDate']),
      endsAt: this.toDateInput(campaign['endsAt'] ?? campaign['endDate']),
      statusId: campaign['statusId'] ?? 1,
      isActive: campaign['isActive'] ?? true,
    };
    this.loadBanners(campaign);
  }

  deleteCampaign(campaign: AdCampaign): void {
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId || campaign.id === undefined || campaign.id === null || !this.canEdit() || !confirm('Eliminar esta campana.')) return;
    this.loading.set(true);
    this.#adsService.deleteCampaign(businessId, campaign.id).subscribe({
      next: () => this.afterMutation('Campana eliminada.'),
      error: (err) => this.fail(err),
    });
  }

  loadBanners(campaign: AdCampaign): void {
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId || campaign.id === undefined || campaign.id === null || this.isSuperAdmin()) return;
    this.selectedCampaignId = String(campaign.id);
    this.#adsService.getBanners(businessId, campaign.id).subscribe({
      next: (response) => this.banners.set(this.extractArray(response) as AdBanner[]),
      error: () => this.banners.set([]),
    });
  }

  saveBanner(): void {
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId || !this.selectedCampaignId) return;
    const request$ = this.selectedBannerId
      ? this.#adsService.updateBanner(businessId, this.selectedCampaignId, this.selectedBannerId, this.bannerPayload)
      : this.#adsService.createBanner(businessId, this.selectedCampaignId, this.bannerPayload);
    request$.subscribe({
      next: () => {
        this.#alertService.displaySuccess('Banner guardado.');
        this.bannerPayload = this.emptyBanner();
        this.selectedBannerId = '';
        this.loadBanners({ id: this.selectedCampaignId });
      },
      error: (err) => this.fail(err),
    });
  }

  editBanner(banner: AdBanner): void {
    this.selectedBannerId = String(banner.id ?? '');
    this.bannerPayload = {
      title: banner['title'] ?? '',
      imageUrl: banner['imageUrl'] ?? banner['image'] ?? '',
      targetUrl: banner['targetUrl'] ?? banner['url'] ?? '',
      cta: banner['cta'] ?? '',
      placement: banner['placement'] ?? '',
      city: banner['city'] ?? '',
    };
  }

  deleteBanner(banner: AdBanner): void {
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId || !this.selectedCampaignId || banner.id === undefined || banner.id === null || !confirm('Eliminar este banner.')) return;
    this.#adsService.deleteBanner(businessId, this.selectedCampaignId, banner.id).subscribe({
      next: () => {
        this.#alertService.displaySuccess('Banner eliminado.');
        this.loadBanners({ id: this.selectedCampaignId });
      },
      error: (err) => this.fail(err),
    });
  }

  approve(campaign: AdCampaign): void {
    if (campaign.id === undefined || campaign.id === null) return;
    this.#adsService.approveCampaign(campaign.id).subscribe({
      next: () => this.afterMutation('Campana aprobada.'),
      error: (err) => this.fail(err),
    });
  }

  reject(campaign: AdCampaign): void {
    const note = prompt('Motivo del rechazo.');
    if (campaign.id === undefined || campaign.id === null || !note) return;
    this.#adsService.rejectCampaign(campaign.id, note).subscribe({
      next: () => this.afterMutation('Campana rechazada.'),
      error: (err) => this.fail(err),
    });
  }

  resetCampaign(): void {
    this.selectedCampaignId = '';
    this.selectedBannerId = '';
    this.campaignPayload = this.emptyCampaign();
    this.bannerPayload = this.emptyBanner();
    this.banners.set([]);
  }

  value(item: Record<string, unknown>, ...keys: string[]): unknown {
    return keys.map(key => item[key]).find(value => value !== undefined && value !== null && value !== '') ?? '-';
  }

  private afterMutation(message: string): void {
    this.loading.set(false);
    this.#alertService.displaySuccess(message);
    this.resetCampaign();
    this.loadCampaigns();
  }

  private fail(err: unknown): void {
    this.loading.set(false);
    this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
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
    return { name: '', description: '', startsAt: '', endsAt: '', statusId: 1, isActive: true };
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
