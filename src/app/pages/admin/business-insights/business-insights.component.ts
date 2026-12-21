import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { Observable } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { BusinessOwnerInsightsService } from '../../../core/admin-api/business-owner-insights.service';
import {
  BusinessContentStatusItem,
  BusinessFavoriteStats,
  BusinessQrScanItem,
} from '../../../core/admin-api/business-owner-insights.models';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { contentResourceStatusLabel, formatAdminDate } from '../../../core/admin-api/content-status.util';

type InsightTab = 'favorites' | 'content' | 'qr';

@Component({
  selector: 'app-business-insights',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './business-insights.component.html',
  styleUrl: './business-insights.component.scss',
})
export class BusinessInsightsComponent implements OnInit {
  #api = inject(BusinessOwnerInsightsService);
  #context = inject(BusinessContextService);
  #errors = inject(ApiErrorService);
  #route = inject(ActivatedRoute);

  readonly formatDate = formatAdminDate;
  readonly contentStatusLabel = contentResourceStatusLabel;

  loading = signal(false);
  error = signal('');
  activeTab = signal<InsightTab>('favorites');
  favorites = signal<BusinessFavoriteStats | null>(null);
  contentItems = signal<BusinessContentStatusItem[]>([]);
  qrScans = signal<BusinessQrScanItem[]>([]);
  qrTotalPages = signal(1);

  businessId = '';
  qrPage = 1;
  qrFrom = '';
  qrTo = '';

  readonly tabs: Array<{ key: InsightTab; label: string }> = [
    { key: 'favorites', label: 'Favoritos' },
    { key: 'content', label: 'Estado contenido' },
    { key: 'qr', label: 'Escaneos QR' },
  ];

  ngOnInit(): void {
    this.businessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#context.activeBusinessId() ?? '';
    if (this.businessId) this.#context.setSelectedBusinessId(this.businessId);
    this.loadTab('favorites');
  }

  setTab(tab: InsightTab): void {
    this.activeTab.set(tab);
    this.loadTab(tab);
  }

  loadTab(tab: InsightTab): void {
    if (!this.businessId) {
      this.error.set('Selecciona un negocio para ver analitica.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    let request$: Observable<ApiResponse<unknown>>;
    if (tab === 'favorites') request$ = this.#api.getFavoriteStats(this.businessId);
    else if (tab === 'content') request$ = this.#api.getContentStatus(this.businessId);
    else request$ = this.#api.getQrScans(this.businessId, { page: this.qrPage, pageSize: 30, from: this.qrFrom || undefined, to: this.qrTo || undefined });

    request$.pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudo cargar la informacion.');
          return;
        }
        const data = response.value ?? response.data ?? null;
        if (tab === 'favorites') this.favorites.set(data as BusinessFavoriteStats);
        if (tab === 'content') {
          const items = (data as { items?: BusinessContentStatusItem[] })?.items ?? [];
          this.contentItems.set(items);
        }
        if (tab === 'qr') {
          const page = data as { items?: BusinessQrScanItem[]; totalPages?: number };
          this.qrScans.set(Array.isArray(page?.items) ? page.items : []);
          this.qrTotalPages.set(page?.totalPages ?? 1);
        }
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  resourceTypeLabel(type: string | undefined): string {
    const labels: Record<string, string> = {
      AdCampaign: 'Publicidad',
      Promotion: 'Promocion',
      Bonus: 'Bono',
      Product: 'Producto',
      Event: 'Evento',
    };
    return labels[String(type ?? '')] ?? (type ? String(type) : '-');
  }

  qrResultLabel(result: string | undefined): string {
    const key = String(result ?? '').toLowerCase();
    const labels: Record<string, string> = { valid: 'Valido', redeemed: 'Canjeado', invalid: 'Invalido' };
    return labels[key] ?? (result ? String(result) : '-');
  }
}
