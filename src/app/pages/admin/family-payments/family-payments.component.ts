import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminFamilyPaymentsService } from '../../../core/admin-api/admin-family-payments.service';
import {
  FAMILY_PAYMENT_APPROVAL_STATUSES,
  FAMILY_PAYMENT_BRANDS,
  FAMILY_PAYMENT_CARD_STATUSES,
  FAMILY_PAYMENT_MODES,
  FAMILY_PAYMENT_SOURCES,
  FAMILY_PAYMENT_STATUSES,
  FamilyPaymentApprovalRow,
  FamilyPaymentAuditRow,
  FamilyPaymentCardRow,
  FamilyPaymentDetail,
  FamilyPaymentExportFormat,
  FamilyPaymentListFilters,
  FamilyPaymentNotificationRow,
  FamilyPaymentRow,
  FamilyPaymentStats,
} from '../../../core/admin-api/admin-family-payments.models';
import { exportFamilyPaymentsClient, exportFamilyPaymentsFromApi } from '../../../core/admin-api/family-payment-export.util';
import {
  canAccessFamilyPaymentsModule,
  canExportFamilyPayments,
  canViewFamilyPaymentAuditIp,
  canViewFamilyPaymentPayload,
  canViewFamilyPaymentStats,
  resolveFamilyPaymentRole,
} from '../../../core/admin-api/family-payment-role.util';
import { FamilyPaymentRealtimeService } from '../../../core/admin-api/family-payment-realtime.service';
import {
  approvalRowId,
  auditActionLabel,
  auditIp,
  auditResult,
  auditUserId,
  buildTimelineFromDetail,
  familyPaymentBrandLabel,
  familyPaymentFundSourceLabel,
  familyPaymentStatusClass,
  familyPaymentStatusLabel,
  maskCardLast4,
  notificationPayloadPretty,
  paymentRowId,
  sanitizeFamilyPaymentCard,
} from '../../../core/admin-api/family-payment-status.util';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { formatAdminDate, formatAdminMoney } from '../../../core/admin-api/content-status.util';
import {
  formatBusinessEntity,
  formatChildEntity,
  formatGuardianEntity,
} from '../../../core/admin-api/admin-entity-display.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { extractPagedItems, extractTotalPages } from '../../../core/admin-api/paged-response.util';
import { AdminEntitySearchComponent, EntitySearchSelection } from '../../../shared/admin-entity-search/admin-entity-search.component';
import { LocationSelectorComponent } from '../../../shared/locations/location-selector/location-selector.component';
import { LocationFields } from '../../../shared/locations/location-value.models';

type Tab = 'stats' | 'cards' | 'payments' | 'approvals' | 'audit' | 'events';

@Component({
  selector: 'app-family-payments',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AdminEntitySearchComponent, LocationSelectorComponent],
  templateUrl: './family-payments.component.html',
  styleUrl: './family-payments.component.scss',
})
export class FamilyPaymentsComponent implements OnInit, OnDestroy {
  #api = inject(AdminFamilyPaymentsService);
  #errors = inject(ApiErrorService);
  #session = inject(AdminSessionService);
  #realtime = inject(FamilyPaymentRealtimeService);

  readonly cardStatuses = FAMILY_PAYMENT_CARD_STATUSES;
  readonly paymentStatuses = FAMILY_PAYMENT_STATUSES;
  readonly approvalStatuses = FAMILY_PAYMENT_APPROVAL_STATUSES;
  readonly brands = FAMILY_PAYMENT_BRANDS;
  readonly sources = FAMILY_PAYMENT_SOURCES;
  readonly modes = FAMILY_PAYMENT_MODES;
  readonly formatDate = formatAdminDate;
  readonly formatMoney = formatAdminMoney;
  readonly guardianDisplay = formatGuardianEntity;
  readonly childDisplay = formatChildEntity;
  readonly businessDisplay = formatBusinessEntity;
  readonly statusLabel = familyPaymentStatusLabel;
  readonly statusClass = familyPaymentStatusClass;
  readonly brandLabel = familyPaymentBrandLabel;
  readonly sourceLabel = familyPaymentFundSourceLabel;
  readonly maskLast4 = maskCardLast4;
  readonly paymentId = paymentRowId;
  readonly approvalId = approvalRowId;
  readonly auditUser = auditUserId;
  readonly auditAction = auditActionLabel;
  readonly auditIpValue = auditIp;
  readonly auditResultValue = auditResult;
  readonly payloadPretty = notificationPayloadPretty;

  tab = signal<Tab>('stats');
  loading = signal(false);
  detailLoading = signal(false);
  exportLoading = signal(false);
  error = signal('');
  totalPages = signal(1);

  stats = signal<FamilyPaymentStats | null>(null);
  cards = signal<FamilyPaymentCardRow[]>([]);
  payments = signal<FamilyPaymentRow[]>([]);
  approvals = signal<FamilyPaymentApprovalRow[]>([]);
  auditLogs = signal<FamilyPaymentAuditRow[]>([]);
  events = signal<FamilyPaymentNotificationRow[]>([]);
  selected = signal<FamilyPaymentDetail | null>(null);
  timeline = signal(buildTimelineFromDetail(null));

  role = resolveFamilyPaymentRole(this.#session.getSession(), this.#session.isSuperAdmin());
  canAccess = canAccessFamilyPaymentsModule(this.role);
  canViewStats = canViewFamilyPaymentStats(this.role);
  canExport = canExportFamilyPayments(this.role);
  canViewIp = canViewFamilyPaymentAuditIp(this.role);
  canViewPayload = canViewFamilyPaymentPayload(this.role);

  filters: FamilyPaymentListFilters = {
    page: 1,
    pageSize: 20,
    status: '',
    brand: '',
    guardianUserId: '',
    childProfileId: '',
    businessId: '',
    paymentId: '',
    cardId: '',
    last4: '',
    fundSource: '',
    source: '',
    mode: '',
    country: '',
    city: '',
    guardianCiervoId: '',
    childCiervoId: '',
    businessCiervoId: '',
    fromDate: '',
    toDate: '',
    q: '',
  };

  constructor() {
    effect(() => {
      const tick = this.#realtime.refreshTick();
      if (tick > 0 && this.canAccess) this.load(this.filters.page, false);
    });
  }

  ngOnInit(): void {
    if (!this.canAccess) {
      this.error.set('No tienes permiso para acceder a Family Payments.');
      return;
    }
    this.#realtime.startPolling();
    this.load();
  }

  ngOnDestroy(): void {
    this.#realtime.stopPolling();
  }

  setTab(tab: Tab): void {
    this.tab.set(tab);
    this.selected.set(null);
    this.filters.page = 1;
    this.load(1);
  }

  onGuardianPicked(selection: EntitySearchSelection): void {
    this.filters.guardianUserId = selection.id ?? '';
    this.filters.guardianCiervoId = selection.ciervoId ?? '';
  }

  onChildPicked(selection: EntitySearchSelection): void {
    this.filters.childProfileId = selection.id ?? '';
    this.filters.childCiervoId = selection.ciervoId ?? '';
  }

  onBusinessPicked(selection: EntitySearchSelection): void {
    this.filters.businessId = selection.id ?? '';
    this.filters.businessCiervoId = selection.ciervoId ?? '';
  }

  onLocationChange(location: LocationFields): void {
    this.filters.country = location.country;
    this.filters.city = location.city;
  }

  filterCountry(): string {
    return String(this.filters.country ?? '');
  }

  filterCity(): string {
    return String(this.filters.city ?? '');
  }

  load(page = this.filters.page, showLoader = true): void {
    this.filters.page = page;
    if (showLoader) {
      this.loading.set(true);
      this.error.set('');
    }
    const tab = this.tab();
    if (tab === 'stats') {
      if (!this.canViewStats) {
        this.loading.set(false);
        this.error.set('Tu rol no puede ver estadísticas financieras.');
        return;
      }
      this.#api.getStats(this.filters).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.handleStats(response),
        error: err => this.handleError(err),
      });
      return;
    }
    if (tab === 'cards') {
      this.#api.getCards(this.filters).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.handleCards(response),
        error: err => this.handleError(err),
      });
      return;
    }
    if (tab === 'payments') {
      this.#api.getPayments(this.filters).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.handlePayments(response),
        error: err => this.handleError(err),
      });
      return;
    }
    if (tab === 'approvals') {
      this.#api.getApprovals(this.filters).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.handleApprovals(response),
        error: err => this.handleError(err),
      });
      return;
    }
    if (tab === 'audit') {
      this.#api.getAuditLogs(this.filters).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.handleAudit(response),
        error: err => this.handleError(err),
      });
      return;
    }
    this.#api.getNotificationEvents(this.filters).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => this.handleEvents(response),
      error: err => this.handleError(err),
    });
  }

  openPaymentDetail(row: FamilyPaymentRow): void {
    const id = paymentRowId(row);
    if (!id) {
      this.selected.set(row as FamilyPaymentDetail);
      this.timeline.set(buildTimelineFromDetail(row as FamilyPaymentDetail));
      return;
    }
    this.detailLoading.set(true);
    this.#api.getPayment(id).pipe(finalize(() => this.detailLoading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudo cargar el detalle del pago.');
          return;
        }
        const detail = (response.value ?? response.data ?? row) as FamilyPaymentDetail;
        this.selected.set(detail);
        this.timeline.set(buildTimelineFromDetail(detail));
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  closeDetail(): void {
    this.selected.set(null);
    this.timeline.set(buildTimelineFromDetail(null));
  }

  export(format: FamilyPaymentExportFormat): void {
    if (!this.canExport) return;
    this.exportLoading.set(true);
    const tab = this.exportTabKey();
    this.#api.exportData(format, { ...this.filters, tab }).subscribe({
      next: async response => {
        this.exportLoading.set(false);
        const blob = response.body;
        if (blob && blob.size > 0) {
          await exportFamilyPaymentsFromApi(blob, format);
          return;
        }
        exportFamilyPaymentsClient(
          tab,
          format,
          this.cards(),
          this.payments(),
          this.approvals(),
          this.auditLogs()
        );
      },
      error: () => {
        this.exportLoading.set(false);
        exportFamilyPaymentsClient(
          this.exportTabKey(),
          format,
          this.cards(),
          this.payments(),
          this.approvals(),
          this.auditLogs()
        );
      },
    });
  }

  tutorId(row: FamilyPaymentRow | FamilyPaymentCardRow | FamilyPaymentApprovalRow): string {
    const id = row.guardianUserId ?? row.tutorUserId;
    return id != null ? String(id) : '-';
  }

  kidId(row: FamilyPaymentRow | FamilyPaymentApprovalRow): string {
    const id = row.kidId ?? row.childProfileId;
    return id != null ? String(id) : '-';
  }

  safeCards(): FamilyPaymentCardRow[] {
    return this.cards().map(sanitizeFamilyPaymentCard);
  }

  realtimeLabel(): string {
    const at = this.#realtime.lastEventAt();
    return at ? `Actualizado ${formatAdminDate(at)}` : 'Escuchando eventos…';
  }

  private exportTabKey(): 'cards' | 'payments' | 'approvals' | 'audit' {
    const tab = this.tab();
    if (tab === 'cards') return 'cards';
    if (tab === 'approvals') return 'approvals';
    if (tab === 'audit') return 'audit';
    return 'payments';
  }

  private handleStats(response: ApiResponse<FamilyPaymentStats>): void {
    if (response.status === false) {
      this.error.set(response.msg ?? 'No se pudieron cargar estadísticas.');
      this.stats.set(null);
      return;
    }
    this.stats.set((response.value ?? response.data ?? null) as FamilyPaymentStats | null);
  }

  private handleCards(response: ApiResponse<unknown>): void {
    if (response.status === false) {
      this.error.set(response.msg ?? 'No se pudieron cargar tarjetas.');
      this.cards.set([]);
      return;
    }
    this.cards.set(extractPagedItems<FamilyPaymentCardRow>(response));
    this.totalPages.set(extractTotalPages(response));
  }

  private handlePayments(response: ApiResponse<unknown>): void {
    if (response.status === false) {
      this.error.set(response.msg ?? 'No se pudieron cargar pagos.');
      this.payments.set([]);
      return;
    }
    this.payments.set(extractPagedItems<FamilyPaymentRow>(response));
    this.totalPages.set(extractTotalPages(response));
  }

  private handleApprovals(response: ApiResponse<unknown>): void {
    if (response.status === false) {
      this.error.set(response.msg ?? 'No se pudieron cargar aprobaciones.');
      this.approvals.set([]);
      return;
    }
    this.approvals.set(extractPagedItems<FamilyPaymentApprovalRow>(response));
    this.totalPages.set(extractTotalPages(response));
  }

  private handleAudit(response: ApiResponse<unknown>): void {
    if (response.status === false) {
      this.error.set(response.msg ?? 'No se pudo cargar PAYMENT_AUDIT_LOG.');
      this.auditLogs.set([]);
      return;
    }
    this.auditLogs.set(extractPagedItems<FamilyPaymentAuditRow>(response));
    this.totalPages.set(extractTotalPages(response));
  }

  private handleEvents(response: ApiResponse<unknown>): void {
    if (response.status === false) {
      this.error.set(response.msg ?? 'No se pudieron cargar PAYMENT_NOTIFICATION_EVENT.');
      this.events.set([]);
      return;
    }
    this.events.set(extractPagedItems<FamilyPaymentNotificationRow>(response));
    this.totalPages.set(extractTotalPages(response));
  }

  private handleError(err: unknown): void {
    this.error.set(this.#errors.getErrorMessage(err));
  }
}
