import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SUPERADMIN_NAV_HUBS } from '../admin-module-hub/admin-module-hub.config';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import {
  AdminEnterpriseDashboard,
  AdminEnterpriseModuleMetric,
  SuperAdminDashboardSummary,
} from '../../../core/admin-api/admin-dashboard.models';
import { AdminDashboardService } from '../../../core/admin-api/admin-dashboard.service';
import { ApiResponse, isApiFailure } from '../../../core/admin-api/api-response.models';
import { formatAdminDate } from '../../../core/admin-api/content-status.util';

@Component({
  selector: 'app-enterprise-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './enterprise-dashboard.component.html',
  styleUrl: './enterprise-dashboard.component.scss',
})
export class EnterpriseDashboardComponent implements OnInit {
  #api = inject(AdminDashboardService);

  readonly formatDate = formatAdminDate;
  readonly pageSize = 25;
  readonly navHubs = SUPERADMIN_NAV_HUBS;

  loading = signal(false);
  error = signal('');
  dashboard = signal<AdminEnterpriseDashboard | null>(null);
  legacySummary = signal<SuperAdminDashboardSummary | null>(null);
  auditPage = signal(1);

  moduleMaximum = computed(() => {
    const totals = this.dashboard()?.modules.map(item => item.total) ?? [];
    return Math.max(1, ...totals);
  });
  legacyMetrics = computed(() => {
    const summary = this.legacySummary();
    if (!summary) return [];
    return [
      { label: 'Negocios', value: summary.totalBusinesses ?? 0 },
      { label: 'Negocios pendientes', value: summary.pendingBusinesses ?? 0 },
      { label: 'Propietarios', value: summary.totalOwners ?? 0 },
      { label: 'Personal', value: summary.totalStaff ?? 0 },
      { label: 'Clientes', value: summary.totalClients ?? 0 },
      { label: 'Sin propietario', value: summary.businessesWithoutOwnerCount ?? 0 },
    ];
  });

  ngOnInit(): void {
    this.load();
  }

  load(page = this.auditPage()): void {
    this.loading.set(true);
    this.error.set('');
    this.auditPage.set(Math.max(1, page));

    forkJoin({
      enterprise: this.#api.getEnterpriseDashboard(this.auditPage(), this.pageSize).pipe(catchError(() => of(null))),
      legacy: this.#api.getSuperAdminSummary().pipe(catchError(() => of(null))),
    }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: ({ enterprise, legacy }) => {
        this.dashboard.set(this.extract(enterprise));
        this.legacySummary.set(this.extract(legacy));
        if (!this.dashboard()) {
          this.error.set('No se pudieron cargar los indicadores de actividad. Puedes seguir usando los módulos.');
        }
      },
    });
  }

  moduleWidth(item: AdminEnterpriseModuleMetric, field: 'total' | 'active' | 'pending' | 'failed'): number {
    return Math.max(0, Math.min(100, (item[field] / this.moduleMaximum()) * 100));
  }

  outboxTotal(): number {
    const outbox = this.dashboard()?.outbox;
    return outbox ? outbox.pending + outbox.processing + outbox.processed + outbox.deadLetter : 0;
  }

  outboxPercent(value: number): number {
    return this.outboxTotal() ? Math.max(0, (value / this.outboxTotal()) * 100) : 0;
  }

  private extract<T>(response: ApiResponse<T> | null): T | null {
    if (!response || isApiFailure(response)) return null;
    return response.value ?? response.data ?? null;
  }
}
