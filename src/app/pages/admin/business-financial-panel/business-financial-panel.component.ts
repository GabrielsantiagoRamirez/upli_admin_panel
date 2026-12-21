import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminBusinessFinancialService } from '../../../core/admin-api/admin-business-financial.service';
import { BusinessFinancialSummary } from '../../../core/admin-api/admin-paid-content.models';
import { formatAdminDate, formatAdminMoney } from '../../../core/admin-api/content-status.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';

@Component({
  selector: 'app-business-financial-panel',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './business-financial-panel.component.html',
  styleUrl: './business-financial-panel.component.scss',
})
export class BusinessFinancialPanelComponent implements OnChanges {
  @Input({ required: true }) businessId = '';

  #api = inject(AdminBusinessFinancialService);
  #errors = inject(ApiErrorService);

  readonly formatDate = formatAdminDate;
  readonly formatMoney = formatAdminMoney;

  loading = signal(false);
  error = signal('');
  summary = signal<BusinessFinancialSummary | null>(null);

  ngOnChanges(): void {
    if (this.businessId) this.load();
  }

  load(): void {
    if (!this.businessId) return;
    this.loading.set(true);
    this.error.set('');
    this.#api.getFinancialSummary(this.businessId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudo cargar el resumen financiero.');
          this.summary.set(null);
          return;
        }
        this.summary.set((response.value ?? response.data ?? null) as BusinessFinancialSummary | null);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  currency(): string {
    return this.summary()?.currency ?? 'COP';
  }
}
