import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminMoveService } from '../../../core/admin-api/admin-move.service';
import { extractApiPaged } from '../../../core/admin-api/admin-list.util';
import { MoveDriverFilters, MoveDriverProfileDto } from '../../../core/admin-api/admin-move.models';
import {
  MOVE_DRIVER_STATUS_OPTIONS,
  moveDriverStatusClass,
  moveDriverStatusLabel,
} from '../../../core/admin-api/move-status.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { isApiFailure } from '../../../core/admin-api/api-response.models';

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

  readonly statusOptions = MOVE_DRIVER_STATUS_OPTIONS;
  readonly statusLabel = moveDriverStatusLabel;
  readonly statusClass = moveDriverStatusClass;

  loading = signal(false);
  error = signal('');
  drivers = signal<MoveDriverProfileDto[]>([]);
  totalPages = signal(1);
  total = signal(0);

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
      countryCode: query.get('countryCode') ?? this.filters.countryCode,
      city: query.get('city') ?? this.filters.city,
      page: this.positiveInteger(query.get('page'), this.filters.page ?? 1),
      pageSize: this.positiveInteger(query.get('pageSize'), this.filters.pageSize ?? 30),
    };
    this.load();
  }

  load(page = this.filters.page ?? 1): void {
    this.filters.page = page;
    this.syncQuery();
    this.loading.set(true);
    this.error.set('');
    this.#api
      .getDrivers(this.filters)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response) => {
          if (isApiFailure(response)) {
            this.error.set(response.msg ?? response.message ?? 'No se pudieron cargar los conductores.');
            this.drivers.set([]);
            return;
          }
          const paged = extractApiPaged<MoveDriverProfileDto>(response);
          this.drivers.set(paged.items);
          this.filters.page = paged.page;
          this.syncQuery();
          this.totalPages.set(paged.totalPages);
          this.total.set(paged.total);
        },
        error: (err) => this.error.set(this.#errors.getErrorMessage(err)),
      });
  }

  vehiclesActive(driver: MoveDriverProfileDto): number {
    return (driver.vehicles ?? []).filter((v) => Number(v.status) === 2).length;
  }

  docsPending(driver: MoveDriverProfileDto): number {
    return (driver.documents ?? []).filter((d) => Number(d.status) === 1).length;
  }

  private positiveInteger(value: string | null, fallback: number): number {
    const parsed = Number(value);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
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
