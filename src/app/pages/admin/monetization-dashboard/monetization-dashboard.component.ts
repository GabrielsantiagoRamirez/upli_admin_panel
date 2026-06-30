import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { AdminMonetizationService } from '../../../core/admin-api/admin-monetization.service';
import { MonetizationDashboard } from '../../../core/admin-api/admin-paid-content.models';
import { formatAdminMoney } from '../../../core/admin-api/content-status.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';

@Component({
  selector: 'app-monetization-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './monetization-dashboard.component.html',
  styleUrl: './monetization-dashboard.component.scss',
})
export class MonetizationDashboardComponent implements OnInit {
  #api = inject(AdminMonetizationService);
  #errors = inject(ApiErrorService);

  readonly formatMoney = formatAdminMoney;

  loading = signal(false);
  error = signal('');
  data = signal<MonetizationDashboard | null>(null);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.#api.getDashboard().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudo cargar el dashboard de monetización.');
          this.data.set(null);
          return;
        }
        this.data.set((response.value ?? response.data ?? null) as MonetizationDashboard | null);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  currency(): string {
    return this.data()?.currency ?? 'COP';
  }
}
