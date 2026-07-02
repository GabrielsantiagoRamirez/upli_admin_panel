import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Observable } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { BusinessOwnerInsightsService } from '../../../core/admin-api/business-owner-insights.service';
import {
  BusinessReportBookings,
  BusinessReportDelivery,
  BusinessReportOverview,
  BusinessReportRevenue,
} from '../../../core/admin-api/business-owner-insights.models';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { formatAdminMoney } from '../../../core/admin-api/content-status.util';

type ReportTab = 'overview' | 'bookings' | 'revenue' | 'delivery';

@Component({
  selector: 'app-business-reports',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './business-reports.component.html',
  styleUrl: './business-reports.component.scss',
})
export class BusinessReportsComponent implements OnInit {
  #api = inject(BusinessOwnerInsightsService);
  #context = inject(BusinessContextService);
  #errors = inject(ApiErrorService);
  #route = inject(ActivatedRoute);

  loading = signal(false);
  error = signal('');
  activeTab = signal<ReportTab>('overview');
  overview = signal<BusinessReportOverview | null>(null);
  bookings = signal<BusinessReportBookings | null>(null);
  revenue = signal<BusinessReportRevenue | null>(null);
  delivery = signal<BusinessReportDelivery | null>(null);

  businessId = '';
  bookingFrom = '';
  bookingTo = '';
  revenuePeriod = 'month';

  readonly tabs: Array<{ key: ReportTab; label: string }> = [
    { key: 'overview', label: 'Resumen' },
    { key: 'bookings', label: 'Reservas' },
    { key: 'revenue', label: 'Ingresos' },
    { key: 'delivery', label: 'Domicilios' },
  ];

  ngOnInit(): void {
    this.businessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#context.activeBusinessId() ?? '';
    if (this.businessId) this.#context.setSelectedBusinessId(this.businessId);
    this.loadTab('overview');
  }

  setTab(tab: ReportTab): void {
    this.activeTab.set(tab);
    this.loadTab(tab);
  }

  loadTab(tab: ReportTab): void {
    if (!this.businessId) {
      this.error.set('Selecciona un negocio para ver reportes.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    let request$: Observable<ApiResponse<unknown>>;
    if (tab === 'overview') request$ = this.#api.getReportOverview(this.businessId);
    else if (tab === 'bookings') request$ = this.#api.getReportBookings(this.businessId, this.bookingFrom || undefined, this.bookingTo || undefined);
    else if (tab === 'revenue') request$ = this.#api.getReportRevenue(this.businessId, this.revenuePeriod);
    else request$ = this.#api.getReportDelivery(this.businessId);

    request$.pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudo cargar el reporte.');
          return;
        }
        const data = response.value ?? response.data ?? null;
        if (tab === 'overview') this.overview.set(data as BusinessReportOverview);
        if (tab === 'bookings') this.bookings.set(data as BusinessReportBookings);
        if (tab === 'revenue') this.revenue.set(data as BusinessReportRevenue);
        if (tab === 'delivery') this.delivery.set(data as BusinessReportDelivery);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  money(value: unknown, currency?: string): string {
    return formatAdminMoney(value, currency ?? this.overview()?.currency ?? this.revenue()?.currency ?? 'COP');
  }

  reportEntries(data: Record<string, unknown> | null | undefined): Array<[string, string]> {
    if (!data) return [];
    const skip = new Set(['topServices', 'byDay', 'byChannel', 'items']);
    return Object.entries(data)
      .filter(([key, value]) => !skip.has(key) && (typeof value !== 'object' || value === null))
      .map(([key, value]) => [this.label(key), String(value ?? '—')]);
  }

  private label(key: string): string {
    const labels: Record<string, string> = {
      period: 'Periodo',
      bookingsTotal: 'Reservas totales',
      bookingsConfirmed: 'Reservas confirmadas',
      revenueTotal: 'Ingresos totales',
      ordersDelivered: 'Pedidos entregados',
      newCustomers: 'Clientes nuevos',
      adsImpressions: 'Impresiones ads',
      adsClicks: 'Clics ads',
      total: 'Total',
      confirmed: 'Confirmadas',
      cancelled: 'Canceladas',
      noShow: 'Inasistencias',
      netToBusiness: 'Neto al negocio',
      commissions: 'Comisiones',
      ordersTotal: 'Pedidos totales',
      averageDeliveryMinutes: 'Tiempo promedio (min)',
      cancellationRate: 'Tasa cancelacion',
    };
    return labels[key] ?? key;
  }
}
