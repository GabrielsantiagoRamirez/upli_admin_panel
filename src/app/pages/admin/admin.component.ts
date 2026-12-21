import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import { AdminDashboardService } from '../../core/admin-api/admin-dashboard.service';
import {
  DashboardActivityItem,
  DashboardEventItem,
  DashboardVakupliItem,
  OwnerDashboardSummary,
  StaffDashboardSummary,
} from '../../core/admin-api/admin-dashboard.models';
import { activityTypeLabel } from '../../core/admin-api/business-owner-insights.models';
import { ApiErrorService } from '../../core/admin-api/api-error.service';
import { ApiResponse } from '../../core/admin-api/api-response.models';
import { BusinessContextService } from '../../core/admin-api/business-context.service';
import { AdminSessionService } from '../../core/admin-api/admin-session.service';
import { BusinessMembershipContextService } from '../../core/admin-api/business-membership-context.service';
import { MEMBERSHIP_REFRESH_EVENT } from '../../core/admin-api/business-membership.util';
import { OwnerMembership } from '../../core/admin-api/admin-memberships.models';
import { formatAdminDate, formatAdminMoney } from '../../core/admin-api/content-status.util';
import { BusinessRegistrationStatusComponent } from './business-registration-status/business-registration-status.component';
import { BusinessRegistrationStatusResponse } from '../../core/admin-api/business-registration.models';
import { BusinessRegistrationService } from '../../core/admin-api/business-registration.service';
import { isWebPlanEnforcementDisabled } from '../../core/admin-api/web-commercial.config';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, RouterLink, BusinessRegistrationStatusComponent],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.scss'
})
export class AdminComponent implements OnInit {
  #dashboardService = inject(AdminDashboardService);
  #apiErrorService = inject(ApiErrorService);
  #businessContext = inject(BusinessContextService);
  #sessionService = inject(AdminSessionService);
  #membershipContext = inject(BusinessMembershipContextService);
  #businessRegistration = inject(BusinessRegistrationService);

  readonly formatDate = formatAdminDate;
  readonly activityTypeLabel = activityTypeLabel;

  loading = signal<boolean>(false);
  error = signal<string>('');

  summary = signal<Record<string, unknown> | null>(null);
  ownerSummary = signal<OwnerDashboardSummary | null>(null);
  staffSummary = signal<StaffDashboardSummary | null>(null);
  activity = signal<DashboardActivityItem[]>([]);
  events = signal<DashboardEventItem[]>([]);
  vakupli = signal<DashboardVakupliItem[]>([]);
  recentOwners = signal<unknown[]>([]);
  recentStaff = signal<unknown[]>([]);
  businessesWithoutOwner = signal<unknown[]>([]);
  recentAuditLogs = signal<unknown[]>([]);
  executiveReports = signal<Array<{ type: string; data: Record<string, unknown> | null }>>([]);
  membership = signal<OwnerMembership | null>(null);
  businessRegistration = signal<BusinessRegistrationStatusResponse | null>(null);

  ownerMetrics = computed(() => {
    const s = this.ownerSummary();
    if (!s) return [];
    const currency = s.currency ?? 'COP';
    const salesToday = s.salesToday ?? s.totalRevenueToday;
    const salesMonth = s.salesMonth ?? s.totalRevenueMonth;
    const delta = s.salesMonthDeltaPercent;
    const deltaLabel = delta == null || Number.isNaN(Number(delta))
      ? 'vs mes anterior'
      : `${Number(delta) >= 0 ? '+' : ''}${Number(delta).toFixed(1)}% vs mes anterior`;
    return [
      { label: 'Ventas hoy', value: formatAdminMoney(salesToday, currency), hint: s.businessStatusLabel || 'Operación diaria' },
      { label: 'Ventas del mes', value: formatAdminMoney(salesMonth, currency), hint: deltaLabel },
      { label: 'Ticket promedio', value: formatAdminMoney(s.averageTicketToday ?? s.averageTicketMonth, currency), hint: 'Hoy / mes' },
      { label: 'Clientes nuevos', value: this.formatCount(s.newCustomersMonth), hint: 'Mes en curso' },
      { label: 'Wallet recibida', value: formatAdminMoney(s.walletReceivedToday ?? s.walletReceivedMonth, currency), hint: 'Hoy / mes' },
      { label: 'Pagos QR / NFC', value: `${this.formatCount(s.qrPaymentsToday)} / ${this.formatCount(s.nfcPaymentsToday)}`, hint: 'Hoy' },
      { label: 'Reservas activas', value: this.formatCount(s.activeBookings ?? s.confirmedBookings), hint: 'Pendientes + confirmadas' },
      { label: 'Delivery en curso', value: this.formatCount(s.deliveryInProgress), hint: 'Pedidos activos' },
      { label: 'Pedidos pendientes', value: this.formatCount(s.pendingOrders), hint: 'Requieren acción' },
      { label: 'Cancelaciones', value: this.formatCount(s.cancellationsToday ?? s.cancellationsMonth), hint: 'Hoy / mes' },
      { label: 'Chats / alertas', value: this.formatCount(s.importantNotifications ?? s.unreadChats), hint: 'Atención' },
      { label: 'Calificación', value: s.averageRating != null ? Number(s.averageRating).toFixed(1) : '—', hint: `${this.formatCount(s.reviewsCount)} reseñas` },
      { label: 'Membresía', value: s.membershipLevel || '—', hint: s.membershipPlanId != null ? `Plan #${s.membershipPlanId}` : 'Plan activo' },
      { label: 'Eventos activos', value: this.formatCount(s.activeEvents), hint: 'Publicados' },
      { label: 'Pagos pendientes', value: this.formatCount(s.pendingPayments), hint: 'Por confirmar' },
      { label: 'Estado negocio', value: s.businessStatusLabel || s.businessStatus || '—', hint: 'Operativo' },
    ];
  });

  ownerTopProducts = computed(() => this.ownerSummary()?.topProducts ?? []);
  ownerPeakHours = computed(() => this.ownerSummary()?.peakHours ?? []);

  staffTaskMetrics = computed(() => {
    const tasks = this.staffSummary()?.todayTasks;
    if (!tasks) return [];
    return [
      { label: 'Reservas pendientes', value: this.formatCount(tasks.pendingBookings) },
      { label: 'Pedidos por preparar', value: this.formatCount(tasks.ordersToPrepare) },
      { label: 'Chats sin leer', value: this.formatCount(tasks.unreadChats) },
      { label: 'Pagos hoy', value: this.formatCount(tasks.paymentsToday) },
    ];
  });

  metrics = computed(() => {
    const summary = this.summary();
    if (!summary) return [] as Array<[string, number | string]>;
    if (this.isSuperAdmin()) {
      return [
        ['Negocios creados', this.metricNumber('totalBusinesses', 'businessesTotal', 'totalNegocios')],
        ['Negocios activos/aprobados', this.metricNumber('approvedBusinesses', 'activeBusinesses', 'businessesActive', 'negociosActivos')],
        ['Negocios pendientes', this.metricNumber('pendingBusinesses', 'businessesPending', 'negociosPendientes')],
        ['Dueños creados', this.metricNumber('totalOwners', 'ownersTotal', 'totalDuenos')],
        ['Dueños activos', this.metricNumber('activeOwners', 'ownersActive', 'duenosActivos')],
        ['Personal creado', this.metricNumber('totalStaff', 'staffTotal', 'totalStaff')],
        ['Usuarios clientes', this.metricNumber('totalClients', 'clientsTotal', 'totalUsers', 'totalUsuarios')],
        ['Negocios sin dueño', this.metricNumber('businessesWithoutOwnerCount') || this.businessesWithoutOwner().length],
      ];
    }
    return [];
  });

  isSuperAdmin = () => this.#sessionService.isSuperAdmin();
  isBusinessOwner = () => this.#sessionService.isBusinessOwner();
  isBusinessStaff = () => this.#sessionService.isBusinessStaff();
  businessId = () => this.#sessionService.getBusinessId();
  permissions = () => this.#sessionService.getPermissions();
  ownerBusinessId = () => this.#businessContext.activeBusinessId();

  dashboardTitle = () => this.isSuperAdmin()
    ? 'Panel administrativo'
    : this.isBusinessOwner()
      ? 'Panel del dueno'
      : 'Inicio del personal';

  dashboardDescription = () => this.isSuperAdmin()
    ? 'Vista general del estado operacional y comercial de la plataforma.'
    : this.isBusinessOwner()
      ? 'KPIs operativos, actividad reciente y estado de tu negocio.'
      : 'Tareas del dia y accesos rapidos segun tus permisos.';

  ngOnInit(): void {
    if (typeof window !== 'undefined') {
      window.addEventListener(MEMBERSHIP_REFRESH_EVENT, this.reloadFromMembershipContext);
    }
    this.loadDashboardData();
  }

  private reloadFromMembershipContext = () => {
    if (this.isBusinessOwner()) {
      this.syncMembershipFromContext();
    }
  };

  private syncMembershipFromContext(): void {
    this.membership.set(this.#membershipContext.membership());
  }

  loadDashboardData() {
    this.loading.set(true);
    this.error.set('');

    if (this.isSuperAdmin()) {
      this.loadSuperAdminDashboard();
      return;
    }

    if (this.isBusinessStaff()) {
      this.loadStaffDashboard();
      return;
    }

    this.loadOwnerDashboard();
  }

  private loadStaffDashboard(): void {
    const businessId = this.businessId();
    if (!businessId) {
      this.loading.set(false);
      this.error.set('Tu sesion no tiene negocio asignado. Contacta al dueno.');
      return;
    }
    if (this.permissions().length === 0) {
      this.error.set('No tienes modulos asignados. Solicita permisos al dueno del negocio.');
    }

    this.#dashboardService.getStaffSummary(businessId)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: response => {
          if (response.status === false) {
            this.error.set(response.msg ?? 'No se pudo cargar el resumen operativo.');
            this.staffSummary.set(null);
            return;
          }
          const data = this.extractData(response as ApiResponse<unknown>) as StaffDashboardSummary | null;
          this.staffSummary.set(data);
          if (!data && !this.error()) {
            this.error.set('Sin datos operativos para tu negocio.');
          }
        },
        error: err => {
          this.error.set(this.#apiErrorService.getErrorMessage(err));
          this.staffSummary.set(null);
        },
      });
  }

  private loadOwnerDashboard(): void {
    const businessId = this.#businessContext.activeBusinessId();

    forkJoin({
      registration: this.#businessRegistration.getMine().pipe(catchError(() => of(null))),
      summary: businessId
        ? this.#dashboardService.getSummary(businessId).pipe(catchError(() => of(null)))
        : of(null),
      activity: businessId
        ? this.#dashboardService.getActivity(businessId, 10).pipe(catchError(() => of(null)))
        : of(null),
      events: businessId
        ? this.#dashboardService.getEvents(businessId).pipe(catchError(() => of(null)))
        : of(null),
      vakupli: businessId
        ? this.#dashboardService.getVakupli(businessId).pipe(catchError(() => of(null)))
        : of(null),
      membershipContext: this.#membershipContext.loaded()
        ? of(null)
        : this.#membershipContext.load().pipe(catchError(() => of(null))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ registration, summary, activity, events, vakupli }) => {
          this.syncMembershipFromContext();
          const registrationData = this.extractData(registration as ApiResponse<unknown> | null) as BusinessRegistrationStatusResponse | null;
          this.businessRegistration.set(registrationData);
          if (registrationData && String(registrationData.statusName ?? '').toLowerCase() !== 'active') {
            this.ownerSummary.set(null);
            this.summary.set(null);
            this.activity.set([]);
            this.events.set([]);
            this.vakupli.set([]);
            return;
          }
          if (!businessId) {
            this.error.set('Selecciona un negocio en Mis negocios para ver metricas.');
            return;
          }
          const summaryData = (this.extractData(summary) as OwnerDashboardSummary) ?? null;
          this.ownerSummary.set(summaryData);
          this.summary.set(summaryData as Record<string, unknown>);
          this.activity.set((this.extractData(activity) as DashboardActivityItem[]) ?? []);
          this.events.set((this.extractData(events) as DashboardEventItem[]) ?? []);
          this.vakupli.set((this.extractData(vakupli) as DashboardVakupliItem[]) ?? []);

          const hasSummary = !!summaryData;
          const hasActivity = this.activity().length > 0;
          const hasEvents = this.events().length > 0;

          if (!hasSummary && businessId) {
            this.error.set('No se pudieron cargar las metricas del dashboard. Reintenta o verifica tu negocio activo.');
          } else if (!hasSummary && !hasActivity && !hasEvents) {
            this.error.set('Sin datos actualmente.');
          }
        },
        error: (err) => {
          this.error.set(this.#apiErrorService.getErrorMessage(err));
        },
      });
  }

  private extractData(response: ApiResponse<unknown> | null): unknown {
    if (!response) return null;
    return response.value ?? response.data ?? null;
  }

  private loadSuperAdminDashboard(): void {
    this.#dashboardService.getSuperAdminSummary()
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: legacy => {
        const legacyData = (this.extractData(legacy as ApiResponse<unknown>) as Record<string, unknown>) ?? {};
        this.executiveReports.set([]);
        this.summary.set(legacyData);
        this.recentOwners.set(this.toArray(legacyData['recentOwners'] ?? legacyData['latestOwners']));
        this.recentStaff.set(this.toArray(legacyData['staffCreatedByOwners'] ?? legacyData['recentStaff'] ?? legacyData['latestStaff']));
        this.businessesWithoutOwner.set(this.toArray(legacyData['businessesWithoutOwner']));
        this.recentAuditLogs.set(this.toArray(legacyData['recentAuditLogs'] ?? legacyData['latestAuditLogs'] ?? legacyData['auditLogs']));
        if (!Object.keys(this.summary() ?? {}).length) this.error.set('Sin metricas ejecutivas disponibles actualmente.');
        },
        error: error => this.error.set(this.#apiErrorService.getErrorMessage(error)),
      });
  }

  reloadBusinessRegistration(): void {
    this.loadDashboardData();
  }

  eventStatusLabel(status: string | undefined): string {
    const key = String(status ?? '').toLowerCase();
    const labels: Record<string, string> = {
      published: 'Publicado',
      draft: 'Borrador',
      cancelled: 'Cancelado',
      active: 'Activo',
    };
    return labels[key] ?? (status ? String(status) : '-');
  }

  formatEventRevenue(event: DashboardEventItem): string {
    return formatAdminMoney(event.revenue, this.ownerSummary()?.currency ?? 'COP');
  }

  private metricNumber(...keys: string[]): number {
    const summary = this.summary();
    if (!summary) return 0;
    for (const key of keys) {
      const value = summary[key];
      if (typeof value === 'number') return value;
      if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) {
        return Number(value);
      }
    }
    return 0;
  }

  private formatCount(value: unknown): string {
    if (value === undefined || value === null || value === '') return '0';
    return String(value);
  }

  itemTitle(item: unknown): string {
    if (!item || typeof item !== 'object') return String(item ?? '-');
    const record = item as Record<string, unknown>;
    return String(record['fullName'] ?? record['name'] ?? record['businessName'] ?? record['action'] ?? record['entity'] ?? record['email'] ?? '-');
  }

  itemDetail(item: unknown): string {
    if (!item || typeof item !== 'object') return '';
    const record = item as Record<string, unknown>;
    return String(record['email'] ?? record['description'] ?? record['createdAt'] ?? record['date'] ?? record['status'] ?? '');
  }

  private toArray(value: unknown): unknown[] {
    return Array.isArray(value) ? value : [];
  }

  reportTitle(type: string): string {
    const labels: Record<string, string> = {
      overview: 'Resumen',
      growth: 'Crecimiento',
      events: 'Eventos',
      bookings: 'Reservas',
      businesses: 'Negocios',
      delivery: 'Domicilios',
      rewards: 'Recompensas',
    };
    return labels[type] ?? type;
  }

  reportEntries(report: Record<string, unknown> | null): Array<[string, unknown]> {
    if (!report) return [];
    return Object.entries(report).filter(([, value]) => typeof value !== 'object' || value === null).slice(0, 8);
  }

  membershipPlanLabel(): string {
    const membership = this.membership();
    return String(membership?.planName ?? membership?.planCode ?? membership?.overridePlanCode ?? 'Free');
  }

  membershipUsageRows() {
    return this.#membershipContext.usageRows().slice(0, 8);
  }

  ownerReportsLink(): string {
    const id = this.ownerBusinessId();
    return id ? `/owner/businesses/${id}/reports` : '/owner/businesses';
  }

  ownerReviewsLink(): string {
    const id = this.ownerBusinessId();
    return id ? `/owner/businesses/${id}/reviews` : '/owner/businesses';
  }

  webPlansDisabled = () => isWebPlanEnforcementDisabled();
}
