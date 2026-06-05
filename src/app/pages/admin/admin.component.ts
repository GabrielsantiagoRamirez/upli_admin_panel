import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize } from 'rxjs/operators';
import { AdminDashboardService } from '../../core/admin-api/admin-dashboard.service';
import { ApiErrorService } from '../../core/admin-api/api-error.service';
import { ApiResponse } from '../../core/admin-api/api-response.models';
import { BusinessContextService } from '../../core/admin-api/business-context.service';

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

  loading = signal<boolean>(false);
  error = signal<string>('');

  summary = signal<Record<string, unknown> | null>(null);
  activity = signal<unknown[]>([]);
  events = signal<unknown[]>([]);
  vakupli = signal<unknown[]>([]);

  metrics = computed(() => {
    const summary = this.summary();
    if (!summary) return [];
    return Object.entries(summary).slice(0, 4);
  });

  ngOnInit(): void {
    this.loadDashboardData();
  }

  loadDashboardData() {
    this.loading.set(true);
    this.error.set('');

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
            this.error.set('No se pudo recuperar informacion del dashboard.');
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
}
