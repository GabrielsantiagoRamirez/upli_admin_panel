import { CommonModule, Location } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminMoveService } from '../../../core/admin-api/admin-move.service';
import {
  MoveDocumentDto,
  MoveDriverProfileDto,
  MoveDriverReviewAction,
  MoveVehicleDto,
} from '../../../core/admin-api/admin-move.models';
import {
  MOVE_DRIVER_ACTION_OPTIONS,
  moveDocumentStatusClass,
  moveDocumentStatusLabel,
  moveDocumentTypeLabel,
  moveDriverStatusClass,
  moveDriverStatusLabel,
  moveVehicleCategoryLabel,
  moveVehicleStatusClass,
  moveVehicleStatusLabel,
} from '../../../core/admin-api/move-status.util';
import { formatAdminDate } from '../../../core/admin-api/content-status.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-move-driver-detail',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './move-driver-detail.component.html',
  styleUrl: './move-driver-detail.component.scss',
})
export class MoveDriverDetailComponent implements OnInit {
  #route = inject(ActivatedRoute);
  #api = inject(AdminMoveService);
  #errors = inject(ApiErrorService);
  #alert = inject(AlertService);
  #location = inject(Location);

  readonly actionOptions = MOVE_DRIVER_ACTION_OPTIONS;
  readonly driverStatusLabel = moveDriverStatusLabel;
  readonly driverStatusClass = moveDriverStatusClass;
  readonly vehicleStatusLabel = moveVehicleStatusLabel;
  readonly vehicleStatusClass = moveVehicleStatusClass;
  readonly vehicleCategoryLabel = moveVehicleCategoryLabel;
  readonly documentStatusLabel = moveDocumentStatusLabel;
  readonly documentStatusClass = moveDocumentStatusClass;
  readonly documentTypeLabel = moveDocumentTypeLabel;
  readonly formatDate = formatAdminDate;

  id = '';
  loading = signal(false);
  busy = signal(false);
  error = signal('');
  driver = signal<MoveDriverProfileDto | null>(null);

  reviewAction: MoveDriverReviewAction = 'approve';
  reviewReason = '';

  canOperate = computed(() => {
    const d = this.driver();
    if (!d) return false;
    const approved = Number(d.status) === 2;
    const hasActiveVehicle = (d.vehicles ?? []).some((v) => Number(v.status) === 2);
    return approved && hasActiveVehicle;
  });

  ngOnInit(): void {
    this.id = this.#route.snapshot.paramMap.get('id') ?? '';
    this.load();
  }

  load(): void {
    if (!this.id) return;
    this.loading.set(true);
    this.error.set('');
    this.#api
      .getDriverById(this.id)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response) => {
          const value = (response.value ?? response.data ?? null) as MoveDriverProfileDto | null;
          this.driver.set(value);
          if (!value) this.error.set(response.msg ?? response.message ?? 'Conductor no encontrado.');
        },
        error: (err) => this.error.set(this.#errors.getErrorMessage(err)),
      });
  }

  goBack(): void {
    this.#location.back();
  }

  submitDriverReview(): void {
    if ((this.reviewAction === 'reject' || this.reviewAction === 'suspend' || this.reviewAction === 'block') && !this.reviewReason.trim()) {
      this.#alert.displayError('Indica el motivo para esta acción.');
      return;
    }
    this.busy.set(true);
    this.#api
      .reviewDriver(this.id, { action: this.reviewAction, reason: this.reviewReason.trim() || undefined })
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: (response) => {
          if (response.status === false && response.success === false) {
            this.#alert.displayError(response.msg ?? response.message ?? 'No se pudo aplicar la acción.');
            return;
          }
          this.#alert.displaySuccess('Acción aplicada correctamente.');
          this.reviewReason = '';
          this.load();
        },
        error: (err) => this.#alert.displayError(this.#errors.getErrorMessage(err)),
      });
  }

  reviewDocument(doc: MoveDocumentDto, action: 'approve' | 'reject'): void {
    const notes = action === 'reject' ? (prompt('Notas de rechazo (opcional):') ?? undefined) : undefined;
    this.busy.set(true);
    this.#api
      .reviewDocument(doc.id, { action, notes })
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: () => {
          this.#alert.displaySuccess(action === 'approve' ? 'Documento aprobado.' : 'Documento rechazado.');
          this.load();
        },
        error: (err) => this.#alert.displayError(this.#errors.getErrorMessage(err)),
      });
  }

  reviewVehicle(vehicle: MoveVehicleDto, action: 'approve' | 'reject'): void {
    const notes = action === 'reject' ? (prompt('Notas de rechazo (opcional):') ?? undefined) : undefined;
    this.busy.set(true);
    this.#api
      .reviewVehicle(vehicle.id, { action, notes })
      .pipe(finalize(() => this.busy.set(false)))
      .subscribe({
        next: () => {
          this.#alert.displaySuccess(action === 'approve' ? 'Vehículo aprobado (Activo).' : 'Vehículo rechazado.');
          this.load();
        },
        error: (err) => this.#alert.displayError(this.#errors.getErrorMessage(err)),
      });
  }

  isImage(url?: string): boolean {
    if (!url) return false;
    return /\.(png|jpe?g|gif|webp|bmp)(\?|$)/i.test(url);
  }
}
