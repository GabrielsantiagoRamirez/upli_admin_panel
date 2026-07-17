import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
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
    this.load();
  }

  load(page = this.filters.page ?? 1): void {
    this.filters.page = page;
    this.loading.set(true);
    this.error.set('');
    this.#api
      .getDrivers(this.filters)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response) => {
          if (response.status === false && response.success === false) {
            this.error.set(response.msg ?? response.message ?? 'No se pudieron cargar los conductores.');
            this.drivers.set([]);
            return;
          }
          const paged = extractApiPaged<MoveDriverProfileDto>(response);
          this.drivers.set(paged.items);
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
}
