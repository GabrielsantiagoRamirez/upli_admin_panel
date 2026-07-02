import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminAdsService } from '../../../core/admin-api/admin-ads.service';
import {
  AdCampaign,
  AdCampaignPayment,
  AD_CAMPAIGN_STATUSES,
  adStatusClass,
  adStatusLabel,
} from '../../../core/admin-api/admin-ads.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';
import { AdminEntitySearchComponent, EntitySearchSelection } from '../../../shared/admin-entity-search/admin-entity-search.component';
import { LocationSelectorComponent } from '../../../shared/locations/location-selector/location-selector.component';
import { LocationFields } from '../../../shared/locations/location-value.models';
import { formatBusinessEntity } from '../../../core/admin-api/admin-entity-display.util';

type Tab = 'campaigns' | 'payments';

@Component({
  selector: 'app-ads-audit',
  standalone: true,
  imports: [CommonModule, FormsModule, AdminEntitySearchComponent, LocationSelectorComponent],
  templateUrl: './ads-audit.component.html',
  styleUrl: './ads-audit.component.scss',
})
export class AdsAuditComponent implements OnInit {
  #api = inject(AdminAdsService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);

  readonly statuses = AD_CAMPAIGN_STATUSES;
  readonly statusLabel = adStatusLabel;
  readonly statusClass = adStatusClass;
  readonly businessDisplay = formatBusinessEntity;

  tab = signal<Tab>('campaigns');
  loading = signal(false);
  error = signal('');
  campaigns = signal<AdCampaign[]>([]);
  payments = signal<AdCampaignPayment[]>([]);
  selected = signal<AdCampaign | null>(null);

  campaignFilters = { status: '', businessId: '', businessCiervoId: '', country: '', city: '' };
  paymentFilters = { status: '', businessId: '', businessCiervoId: '', country: '', city: '' };

  ngOnInit(): void {
    this.loadCampaigns();
  }

  onCampaignBusinessPicked(selection: EntitySearchSelection): void {
    this.campaignFilters.businessId = selection.id ?? '';
    this.campaignFilters.businessCiervoId = selection.ciervoId ?? '';
  }

  onPaymentBusinessPicked(selection: EntitySearchSelection): void {
    this.paymentFilters.businessId = selection.id ?? '';
    this.paymentFilters.businessCiervoId = selection.ciervoId ?? '';
  }

  onCampaignLocationChange(location: LocationFields): void {
    this.campaignFilters.country = location.country;
    this.campaignFilters.city = location.city;
  }

  onPaymentLocationChange(location: LocationFields): void {
    this.paymentFilters.country = location.country;
    this.paymentFilters.city = location.city;
  }

  setTab(tab: Tab): void {
    this.tab.set(tab);
    this.error.set('');
    tab === 'campaigns' ? this.loadCampaigns() : this.loadPayments();
  }

  loadCampaigns(): void {
    this.loading.set(true);
    this.error.set('');
    this.#api.getAdminCampaigns(this.campaignFilters).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudieron cargar campanas.');
          return;
        }
        this.campaigns.set(this.extractArray(response) as AdCampaign[]);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  loadPayments(): void {
    this.loading.set(true);
    this.error.set('');
    this.#api.getAdminAdPayments(this.paymentFilters).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudieron cargar pagos.');
          return;
        }
        this.payments.set(this.extractArray(response) as AdCampaignPayment[]);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  openDetail(campaign: AdCampaign): void {
    if (!campaign.id) {
      this.selected.set(campaign);
      return;
    }
    this.#api.getAdminCampaignById(campaign.id).subscribe({
      next: response => this.selected.set((response.value ?? response.data ?? campaign) as AdCampaign),
      error: () => this.selected.set(campaign),
    });
  }

  forcePause(campaign: AdCampaign): void {
    if (!campaign.id || !confirm('Forzar pausa de campana (soporte/fraude)?')) return;
    this.#api.forcePauseCampaign(campaign.id).subscribe({
      next: () => this.afterAction('Campana pausada por soporte.'),
      error: err => this.#alerts.displayError(this.#errors.getErrorMessage(err)),
    });
  }

  reactivate(campaign: AdCampaign): void {
    if (!campaign.id || !confirm('¿Reactivar campaña suspendida?')) return;
    this.#api.reactivateCampaign(campaign.id).subscribe({
      next: () => this.afterAction('Campaña reactivada.'),
      error: err => this.#alerts.displayError(this.#errors.getErrorMessage(err)),
    });
  }

  reject(campaign: AdCampaign): void {
    const reason = prompt('Motivo de rechazo (moderación):');
    if (!campaign.id || !reason?.trim()) return;
    this.#api.rejectCampaign(campaign.id, reason.trim()).subscribe({
      next: () => this.afterAction('Campaña rechazada.'),
      error: err => this.#alerts.displayError(this.#errors.getErrorMessage(err)),
    });
  }

  suspend(campaign: AdCampaign): void {
    const reason = prompt('Motivo de suspension (soporte/fraude):');
    if (!campaign.id || !reason?.trim()) return;
    this.#api.suspendCampaign(campaign.id, reason.trim()).subscribe({
      next: () => this.afterAction('Campana suspendida.'),
      error: err => this.#alerts.displayError(this.#errors.getErrorMessage(err)),
    });
  }

  formatDate(value: unknown): string {
    if (!value) return '-';
    const date = new Date(String(value));
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('es-CO');
  }

  formatMoney(value: unknown, currency = 'COP'): string {
    const amount = Number(value ?? 0);
    if (!Number.isFinite(amount)) return '-';
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency }).format(amount);
  }

  campaignStatus(campaign: AdCampaign): string {
    return String(campaign.status ?? campaign.statusName ?? '-');
  }

  campaignAutoPublished(campaign: AdCampaign): boolean {
    const status = String(campaign.status ?? '').toUpperCase();
    return !!campaign.publishedAt || ['ACTIVE', 'PAID', 'SCHEDULED'].includes(status);
  }

  private afterAction(message: string): void {
    this.#alerts.displaySuccess(message);
    this.selected.set(null);
    this.loadCampaigns();
  }

  private extractArray(response: { value?: unknown; data?: unknown }): unknown[] {
    const data = response.value ?? response.data ?? [];
    if (Array.isArray(data)) return data;
    if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown[] }).items)) {
      return (data as { items: unknown[] }).items;
    }
    return [];
  }
}
