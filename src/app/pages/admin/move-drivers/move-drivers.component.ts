import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AdminMoveService } from '../../../core/admin-api/admin-move.service';
import { extractApiPaged } from '../../../core/admin-api/admin-list.util';
import { MoveDriverFilters, MoveDriverProfileDto } from '../../../core/admin-api/admin-move.models';
import {
  moveDriverStatusClass,
  moveDriverStatusLabel,
} from '../../../core/admin-api/move-status.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { isApiFailure } from '../../../core/admin-api/api-response.models';

type QueueState =
  | 'initial'
  | 'loading'
  | 'empty'
  | 'success'
  | 'forbidden'
  | 'notFound'
  | 'rateLimited'
  | 'offline'
  | 'error';

@Component({
  selector: 'app-move-drivers',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './move-drivers.component.html',
  styleUrl: './move-drivers.component.scss',
})
export class MoveDriversComponent implements OnInit {
  #api = inject(AdminMoveService);
  #errors = inject(ApiErrorService);
  #route = inject(ActivatedRoute);
  #router = inject(Router);

  readonly statusOptions = [
    { value: 'Draft' },
    { value: 'PendingReview' },
    { value: 'Approved' },
    { value: 'Rejected' },
    { value: 'Suspended' },
    { value: 'Blocked' },
  ] as const;
  readonly statusLabel = moveDriverStatusLabel;
  readonly statusClass = moveDriverStatusClass;
  readonly onboardingEnabled = environment.features.moveDriverOnboardingV2;

  readonly state = signal<QueueState>('initial');
  readonly message = signal('');
  readonly drivers = signal<MoveDriverProfileDto[]>([]);
  readonly totalPages = signal(1);
  readonly total = signal(0);

  filters: MoveDriverFilters = {
    status: 'PendingReview',
    countryCode: '',
    city: '',
    page: 1,
    pageSize: 30,
  };

  ngOnInit(): void {
    const query = this.#route.snapshot.queryParamMap;
    this.filters = {
      status: query.get('status') ?? this.filters.status,
      countryCode: this.normalizeCountry(query.get('countryCode') ?? this.filters.countryCode),
      city: query.get('city') ?? this.filters.city,
      page: this.positiveInteger(query.get('page'), this.filters.page ?? 1),
      pageSize: this.pageSize(query.get('pageSize'), this.filters.pageSize ?? 30),
    };
    this.load();
  }

  load(page = this.filters.page ?? 1): void {
    this.filters.page = this.positiveInteger(String(page), 1);
    this.filters.pageSize = this.pageSize(String(this.filters.pageSize ?? ''), 30);
    this.filters.countryCode = this.normalizeCountry(this.filters.countryCode);
    this.filters.city = this.filters.city?.trim() ?? '';
    this.syncQuery();
    this.clearResults();
    this.state.set('loading');
    this.message.set('');
    this.#api
      .getDrivers({ ...this.filters })
      .pipe(finalize(() => {
        if (this.state() === 'loading') this.state.set('error');
      }))
      .subscribe({
        next: (response) => {
          if (isApiFailure(response)) {
            this.state.set('error');
            this.message.set(response.msg ?? response.message ?? 'No se pudieron cargar los conductores.');
            return;
          }
          const paged = extractApiPaged<MoveDriverProfileDto>(response);
          this.drivers.set(paged.items);
          this.filters.page = paged.page;
          this.syncQuery();
          this.totalPages.set(Math.max(1, paged.totalPages));
          this.total.set(paged.total);
          this.state.set(paged.items.length ? 'success' : 'empty');
        },
        error: (err) => this.handleError(err),
      });
  }

  selectStatus(status: string): void {
    this.filters.status = status;
    this.load(1);
  }

  detailLink(driver: MoveDriverProfileDto): (string | number)[] {
    return ['/admin/move/drivers', driver.id, 'onboarding'];
  }

  retry(): void {
    this.load();
  }

  private positiveInteger(value: string | null, fallback: number): number {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
  }

  private pageSize(value: string | null, fallback: number): number {
    const parsed = this.positiveInteger(value, fallback);
    return parsed >= 1 && parsed <= 100 ? parsed : 30;
  }

  private normalizeCountry(value: string | undefined): string {
    return (value ?? '').trim().toUpperCase();
  }

  private clearResults(): void {
    this.drivers.set([]);
    this.total.set(0);
    this.totalPages.set(1);
  }

  private handleError(error: unknown): void {
    this.clearResults();
    this.message.set(this.#errors.getErrorMessage(error));
    if (!(error instanceof HttpErrorResponse)) {
      this.state.set('error');
      return;
    }

    if (error.status === 0) {
      this.state.set('offline');
    } else if (error.status === 403) {
      this.state.set('forbidden');
    } else if (error.status === 404) {
      this.state.set('notFound');
    } else if (error.status === 429) {
      this.state.set('rateLimited');
    } else {
      this.state.set('error');
    }
  }

  private syncQuery(): void {
    void this.#router.navigate([], {
      relativeTo: this.#route,
      queryParams: {
        status: this.filters.status || null,
        countryCode: this.filters.countryCode || null,
        city: this.filters.city || null,
        page: this.filters.page,
        pageSize: this.filters.pageSize,
      },
      replaceUrl: true,
    });
  }
}
