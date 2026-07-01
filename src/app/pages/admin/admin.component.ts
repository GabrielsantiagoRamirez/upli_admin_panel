import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import { AdminDashboardService } from '../../core/admin-api/admin-dashboard.service';
import { ApiErrorService } from '../../core/admin-api/api-error.service';
import { ApiResponse } from '../../core/admin-api/api-response.models';
import { BusinessContextService } from '../../core/admin-api/business-context.service';
import { AdminSessionService } from '../../core/admin-api/admin-session.service';
import { BusinessMembershipContextService } from '../../core/admin-api/business-membership-context.service';
import { MEMBERSHIP_REFRESH_EVENT } from '../../core/admin-api/business-membership.util';
import { OwnerMembership } from '../../core/admin-api/admin-memberships.models';
import { BusinessRegistrationStatusComponent } from './business-registration-status/business-registration-status.component';
import { BusinessRegistrationStatusResponse } from '../../core/admin-api/business-registration.models';
import { BusinessRegistrationService } from '../../core/admin-api/business-registration.service';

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

  loading = signal<boolean>(false);
  error = signal<string>('');

  summary = signal<Record<string, unknown> | null>(null);
  activity = signal<unknown[]>([]);
  events = signal<unknown[]>([]);
  vakupli = signal<unknown[]>([]);
  recentOwners = signal<unknown[]>([]);
  recentStaff = signal<unknown[]>([]);
  businessesWithoutOwner = signal<unknown[]>([]);
  recentAuditLogs = signal<unknown[]>([]);
  executiveReports = signal<Array<{ type: string; data: Record<string, unknown> | null }>>([]);
  membership = signal<OwnerMembership | null>(null);
  membershipUsage = signal<Record<string, unknown>>({});
  membershipLimits = signal<Record<string, unknown>>({});
  businessRegistration = signal<BusinessRegistrationStatusResponse | null>(null);

  metrics = computed(() => {
    const summary = this.summary();
    if (!summary) return [];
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
    return Object.entries(summary).slice(0, 4);
  });

  isSuperAdmin = () => this.#sessionService.isSuperAdmin();
  isBusinessOwner = () => this.#sessionService.isBusinessOwner();
  isBusinessStaff = () => this.#sessionService.isBusinessStaff();
  businessId = () => this.#sessionService.getBusinessId();
  permissions = () => this.#sessionService.getPermissions();
  dashboardTitle = () => this.isSuperAdmin()
    ? 'Panel administrativo'
    : this.isBusinessOwner()
      ? 'Panel del dueno'
      : 'Inicio del personal';
  dashboardDescription = () => this.isSuperAdmin()
    ? 'Vista general del estado operacional y comercial de la plataforma.'
    : this.isBusinessOwner()
      ? 'Gestiona tus negocios y revisa el estado de aprobacion del contenido.'
      : 'Resumen de modulos disponibles segun tus permisos.';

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
    this.membershipUsage.set(this.#membershipContext.usage());
    this.membershipLimits.set(this.#membershipContext.limits());
  }

  loadDashboardData() {
    this.loading.set(true);
    this.error.set('');

    if (this.isSuperAdmin()) {
      this.loadSuperAdminDashboard();
      return;
    }

    if (this.isBusinessStaff()) {
      this.loading.set(false);
      if (!this.businessId()) {
        this.error.set('Tu sesion no tiene negocio asignado. Contacta al dueño.');
      } else if (this.permissions().length === 0) {
        this.error.set('No tienes modulos asignados. Solicita permisos al dueño del negocio.');
      }
      this.summary.set({
        businessId: this.businessId() || '-',
        permissions: this.permissions().length,
      });
      return;
    }

    forkJoin({
      registration: this.#businessRegistration.getMine().pipe(catchError(() => of(null))),
      summary: this.#dashboardService.getSummary(this.#businessContext.activeBusinessId()).pipe(catchError(() => of(null))),
      activity: this.#dashboardService.getActivity(this.#businessContext.activeBusinessId(), 10).pipe(catchError(() => of(null))),
      events: this.#dashboardService.getEvents(this.#businessContext.activeBusinessId()).pipe(catchError(() => of(null))),
      vakupli: this.#dashboardService.getVakupli(this.#businessContext.activeBusinessId()).pipe(catchError(() => of(null))),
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
            this.summary.set(null);
            this.activity.set([]);
            this.events.set([]);
            this.vakupli.set([]);
            return;
          }
          this.summary.set((this.extractData(summary) as Record<string, unknown>) ?? null);
          this.activity.set((this.extractData(activity) as unknown[]) ?? []);
          this.events.set((this.extractData(events) as unknown[]) ?? []);
          this.vakupli.set((this.extractData(vakupli) as unknown[]) ?? []);

          const hasAnyData =
            !!this.summary() ||
            this.activity().length > 0 ||
            this.events().length > 0 ||
            this.vakupli().length > 0;

          if (!hasAnyData) {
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
    const reportTypes = ['overview', 'growth', 'events', 'bookings', 'businesses', 'delivery', 'rewards'];
    forkJoin({
      legacy: this.#dashboardService.getSuperAdminSummary().pipe(catchError(() => of(null))),
      reports: forkJoin(
        Object.fromEntries(reportTypes.map(type => [
          type,
          this.#dashboardService.getAdminReport(type).pipe(catchError(() => of(null))),
        ]))
      ),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe(({ legacy, reports }) => {
        const legacyData = (this.extractData(legacy as ApiResponse<unknown> | null) as Record<string, unknown>) ?? {};
        const normalizedReports = reportTypes.map(type => ({
          type,
          data: (this.extractData((reports as Record<string, ApiResponse<unknown> | null>)[type]) as Record<string, unknown>) ?? null,
        }));
        const overview = normalizedReports.find(report => report.type === 'overview')?.data ?? {};
        this.executiveReports.set(normalizedReports);
        this.summary.set({ ...legacyData, ...overview });
        this.recentOwners.set(this.toArray(legacyData['recentOwners'] ?? legacyData['latestOwners']));
        this.recentStaff.set(this.toArray(legacyData['staffCreatedByOwners'] ?? legacyData['recentStaff'] ?? legacyData['latestStaff']));
        this.businessesWithoutOwner.set(this.toArray(legacyData['businessesWithoutOwner']));
        this.recentAuditLogs.set(this.toArray(legacyData['recentAuditLogs'] ?? legacyData['latestAuditLogs'] ?? legacyData['auditLogs']));
        if (!Object.keys(this.summary() ?? {}).length) this.error.set('Sin metricas ejecutivas disponibles actualmente.');
      });
  }

  reloadBusinessRegistration(): void {
    this.loadDashboardData();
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
}

