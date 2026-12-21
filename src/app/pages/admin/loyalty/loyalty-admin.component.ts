import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminLoyaltyService } from '../../../core/admin-api/admin-loyalty.service';
import {
  CAMPAIGN_STATUS_OPTIONS,
  LOYALTY_COUNTRY_OPTIONS,
  LoyaltyAuditEntry,
  LoyaltyCampaign,
  LoyaltyCountryCode,
  LoyaltyMission,
  PLATFORM_CAMPAIGN_APPLIES,
  emptyPlatformCampaign,
} from '../../../core/admin-api/loyalty.models';
import {
  extractLoyaltyItems,
  extractLoyaltyTotalPages,
  jsonDiffKeys,
  loyaltyErrorHint,
  readApiFieldError,
} from '../../../core/admin-api/loyalty.util';
import { AlertService } from '../../../services/alert.service';

type AdminTab = 'campaigns' | 'missions' | 'audit' | 'adjust' | 'staff';

@Component({
  selector: 'app-loyalty-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './loyalty-admin.component.html',
  styleUrl: './loyalty-admin.component.scss',
})
export class LoyaltyAdminComponent implements OnInit {
  #api = inject(AdminLoyaltyService);
  #alerts = inject(AlertService);

  tab = signal<AdminTab>('campaigns');
  loading = signal(false);
  error = signal('');
  fieldErrors = signal<Record<string, string>>({});

  country = signal<LoyaltyCountryCode>('');
  countryOptions = LOYALTY_COUNTRY_OPTIONS;
  statusOptions = CAMPAIGN_STATUS_OPTIONS;
  appliesOptions = PLATFORM_CAMPAIGN_APPLIES;
  readonly emptyPlatformCampaign = emptyPlatformCampaign;
  appliesFilter = signal('affiliated_businesses');

  campaigns = signal<LoyaltyCampaign[]>([]);
  missions = signal<LoyaltyMission[]>([]);
  audit = signal<LoyaltyAuditEntry[]>([]);
  preview = signal<unknown>(null);
  previewWarnings = signal<string[]>([]);
  totalPages = signal(1);

  campaignFilters = { page: 1, pageSize: 20, status: '' };
  auditFilters = { page: 1, pageSize: 20, businessId: '', action: '', entityType: '', from: '', to: '' };

  draft = signal<Record<string, unknown>>(emptyPlatformCampaign('affiliated_businesses'));
  selectedCampaignId = signal<number | null>(null);

  missionDraft: Record<string, unknown> = {
    name: '',
    description: '',
    kind: 'purchase_count',
    target: 3,
    period: 'month',
    rewardBucket: 'ciervo_points',
    rewardAmount: 100,
    countryCode: 'CO',
    isActive: true,
  };

  adjustUserId = 0;
  adjustBucket = 'ciervo_points';
  adjustDelta = 0;
  adjustReason = '';

  staffBusinessId = 0;
  staffUserId = 0;
  staffRole = 'campaign_operator';
  staffBranchIds = '';
  staffPermissions = 'loyalty.adjust';

  ngOnInit(): void {
    this.loadTab();
  }

  setTab(t: AdminTab): void {
    this.tab.set(t);
    this.error.set('');
    this.fieldErrors.set({});
    this.loadTab();
  }

  setCountry(c: LoyaltyCountryCode): void {
    this.country.set(c);
    this.loadTab();
  }

  setApplies(applies: string): void {
    this.appliesFilter.set(applies);
    this.draft.set(emptyPlatformCampaign(applies));
    if (this.tab() === 'campaigns') this.loadCampaigns();
  }

  loadTab(): void {
    switch (this.tab()) {
      case 'campaigns':
        this.loadCampaigns();
        break;
      case 'missions':
        this.loadMissions();
        break;
      case 'audit':
        this.loadAudit();
        break;
      default:
        break;
    }
  }

  filteredCampaigns(): LoyaltyCampaign[] {
    const applies = this.appliesFilter();
    return this.campaigns().filter(c => {
      const list = (c.appliesTo as string[] | undefined) ?? [];
      return list.includes(applies);
    });
  }

  loadCampaigns(page = this.campaignFilters.page): void {
    this.campaignFilters.page = page;
    this.loading.set(true);
    this.#api.listCampaigns(this.campaignFilters, this.country()).subscribe({
      next: res => {
        this.loading.set(false);
        if (res.status === false) {
          this.error.set(res.msg ?? 'Error al cargar campañas.');
          return;
        }
        this.campaigns.set(extractLoyaltyItems<LoyaltyCampaign>(res));
        this.totalPages.set(extractLoyaltyTotalPages(res));
      },
      error: err => this.handleError(err),
    });
  }

  loadMissions(): void {
    this.loading.set(true);
    this.#api.listMissions(this.country()).subscribe({
      next: res => {
        this.loading.set(false);
        if (res.status === false) {
          this.error.set(res.msg ?? 'Error al cargar misiones.');
          return;
        }
        const rows = (res.value ?? res.data ?? []) as LoyaltyMission[];
        this.missions.set(Array.isArray(rows) ? rows : []);
      },
      error: err => this.handleError(err),
    });
  }

  loadAudit(page = this.auditFilters.page): void {
    this.auditFilters.page = page;
    this.loading.set(true);
    this.#api.listAudit(this.auditFilters, this.country()).subscribe({
      next: res => {
        this.loading.set(false);
        if (res.status === false) {
          this.error.set(res.msg ?? 'Error al cargar auditoría.');
          return;
        }
        this.audit.set(extractLoyaltyItems<LoyaltyAuditEntry>(res));
        this.totalPages.set(extractLoyaltyTotalPages(res));
      },
      error: err => this.handleError(err),
    });
  }

  runPreview(): void {
    const payload = { ...this.draft(), appliesTo: [this.appliesFilter()] };
    this.#api.previewCampaign(payload, this.country()).subscribe({
      next: res => {
        if (res.status === false) {
          this.failEnvelope(res.msg, res.errorCode, res['field'] as string | undefined);
          return;
        }
        const val = (res.value ?? {}) as { preview?: unknown; warnings?: string[] };
        this.preview.set(val.preview ?? null);
        this.previewWarnings.set(val.warnings ?? []);
      },
      error: err => this.handleError(err),
    });
  }

  saveCampaign(): void {
    const payload = { ...this.draft(), appliesTo: [this.appliesFilter()] };
    const id = this.selectedCampaignId();
    const req$ = id
      ? this.#api.updateCampaign(id, payload, this.country())
      : this.#api.createCampaign(payload, this.country());
    req$.subscribe({
      next: res => {
        if (res.status === false) {
          this.failEnvelope(res.msg, res.errorCode, res['field'] as string | undefined);
          return;
        }
        this.#alerts.displaySuccess(id ? 'Campaña actualizada.' : 'Campaña creada (borrador).');
        this.selectedCampaignId.set((res.value?.id as number) ?? id);
        this.loadCampaigns();
      },
      error: err => this.handleError(err),
    });
  }

  publishCampaign(id: number): void {
    const reason = prompt('Motivo de publicación (opcional):') ?? '';
    this.#api.setCampaignStatus(id, { status: 'published', reason: reason.trim() || undefined }, this.country()).subscribe({
      next: res => {
        if (res.status === false) return this.failEnvelope(res.msg, res.errorCode, res['field'] as string | undefined);
        this.#alerts.displaySuccess('Campaña publicada.');
        this.loadCampaigns();
      },
      error: err => this.handleError(err),
    });
  }

  editCampaign(row: LoyaltyCampaign): void {
    this.selectedCampaignId.set(row.id ?? null);
    this.draft.set({ ...emptyPlatformCampaign(this.appliesFilter()), ...row });
    this.preview.set(null);
  }

  saveMission(): void {
    this.#api.createMission(this.missionDraft, this.country()).subscribe({
      next: res => {
        if (res.status === false) return this.failEnvelope(res.msg, res.errorCode, res['field'] as string | undefined);
        this.#alerts.displaySuccess('Misión creada.');
        this.loadMissions();
      },
      error: err => this.handleError(err),
    });
  }

  deleteMission(id: number): void {
    if (!confirm('¿Eliminar misión?')) return;
    this.#api.deleteMission(id, this.country()).subscribe({
      next: () => {
        this.#alerts.displaySuccess('Misión eliminada.');
        this.loadMissions();
      },
      error: err => this.handleError(err),
    });
  }

  submitAdjust(): void {
    if (!this.adjustUserId || !this.adjustReason.trim()) {
      this.fieldErrors.set({ reason: 'Indica userId y motivo.' });
      return;
    }
    this.#api
      .adjustCustomer(
        this.adjustUserId,
        { bucket: this.adjustBucket, delta: this.adjustDelta, reason: this.adjustReason.trim() },
        this.country()
      )
      .subscribe({
        next: res => {
          if (res.status === false) return this.failEnvelope(res.msg, res.errorCode, res['field'] as string | undefined);
          this.#alerts.displaySuccess('Saldo ajustado.');
        },
        error: err => this.handleError(err),
      });
  }

  saveStaff(): void {
    if (!this.staffBusinessId || !this.staffUserId) {
      this.fieldErrors.set({ staff: 'Indica businessId y userId.' });
      return;
    }
    const branchIds = this.staffBranchIds
      .split(',')
      .map(s => Number(s.trim()))
      .filter(n => Number.isFinite(n) && n > 0);
    const permissions = this.staffPermissions
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);
    this.#api
      .updateBusinessStaff(
        this.staffBusinessId,
        this.staffUserId,
        { role: this.staffRole, branchIds, permissions },
        this.country()
      )
      .subscribe({
        next: res => {
          if (res.status === false) return this.failEnvelope(res.msg, res.errorCode, res['field'] as string | undefined);
          this.#alerts.displaySuccess('Permisos de staff actualizados.');
        },
        error: err => this.handleError(err),
      });
  }

  auditDiff(row: LoyaltyAuditEntry): string[] {
    return jsonDiffKeys(row.before, row.after);
  }

  budgetLabel(c: LoyaltyCampaign): string {
    const used = Number(c.budgetUsed ?? 0);
    const budget = Number(c.budget ?? 0);
    return `${used} / ${budget}`;
  }

  fieldError(name: string): string {
    return this.fieldErrors()[name] ?? '';
  }

  private handleError(err: unknown): void {
    this.loading.set(false);
    const { field, msg, errorCode } = readApiFieldError(err);
    const hint = loyaltyErrorHint(errorCode);
    this.error.set(hint ? `${msg} ${hint}` : msg);
    if (field) this.fieldErrors.set({ [field]: msg });
  }

  private failEnvelope(msg?: string, errorCode?: string, field?: string): void {
    const hint = loyaltyErrorHint(errorCode);
    this.error.set(hint ? `${msg ?? ''} ${hint}`.trim() : (msg ?? 'Error'));
    if (field) this.fieldErrors.set({ [field]: msg ?? '' });
  }
}
