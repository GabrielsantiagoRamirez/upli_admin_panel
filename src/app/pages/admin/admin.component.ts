import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import { AdminDashboardService } from '../../core/admin-api/admin-dashboard.service';
import { ApiErrorService } from '../../core/admin-api/api-error.service';
import { ApiResponse } from '../../core/admin-api/api-response.models';
import { BusinessContextService } from '../../core/admin-api/business-context.service';
import { AdminSessionService } from '../../core/admin-api/admin-session.service';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.scss'
})
export class AdminComponent implements OnInit {
  #dashboardService = inject(AdminDashboardService);
  #apiErrorService = inject(ApiErrorService);
  #businessContext = inject(BusinessContextService);
  #sessionService = inject(AdminSessionService);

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
        ['Staff creado', this.metricNumber('totalStaff', 'staffTotal', 'totalStaff')],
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
    ? 'Dashboard Administrativo'
    : this.isBusinessOwner()
      ? 'Dashboard del dueño'
      : 'Inicio Staff';
  dashboardDescription = () => this.isSuperAdmin()
    ? 'Vista general del estado operacional y comercial de la plataforma.'
    : this.isBusinessOwner()
      ? 'Gestiona tus negocios y revisa el estado de aprobacion del contenido.'
      : 'Resumen de modulos disponibles segun tus permisos.';

  ngOnInit(): void {
    this.loadDashboardData();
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
      summary: this.#dashboardService.getSummary(this.#businessContext.activeBusinessId()).pipe(catchError(() => of(null))),
      activity: this.#dashboardService.getActivity(this.#businessContext.activeBusinessId(), 10).pipe(catchError(() => of(null))),
      events: this.#dashboardService.getEvents(this.#businessContext.activeBusinessId()).pipe(catchError(() => of(null))),
      vakupli: this.#dashboardService.getVakupli(this.#businessContext.activeBusinessId()).pipe(catchError(() => of(null))),
    })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: ({ summary, activity, events, vakupli }) => {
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
    this.#dashboardService
      .getSuperAdminSummary()
      .pipe(
        catchError((err) => {
          const status = Number(err?.status ?? 0);
          if (status === 404) {
            this.error.set('Sin actividad reciente.');
          } else {
            this.error.set(this.#apiErrorService.getErrorMessage(err));
          }
          return of(null);
        }),
        finalize(() => this.loading.set(false))
      )
      .subscribe((response) => {
        const data = (this.extractData(response as ApiResponse<unknown> | null) as Record<string, unknown>) ?? {};
        this.summary.set(data);
        this.recentOwners.set(this.toArray(data['recentOwners'] ?? data['latestOwners']));
        this.recentStaff.set(this.toArray(data['staffCreatedByOwners'] ?? data['recentStaff'] ?? data['latestStaff']));
        this.businessesWithoutOwner.set(this.toArray(data['businessesWithoutOwner']));
        this.recentAuditLogs.set(this.toArray(data['recentAuditLogs'] ?? data['latestAuditLogs'] ?? data['auditLogs']));
        if (!response && !this.error()) {
          this.summary.set({});
        }
      });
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
}

