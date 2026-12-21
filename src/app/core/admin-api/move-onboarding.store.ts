import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, forkJoin, Observable, of } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { AdminMoveOnboardingService } from './admin-move-onboarding.service';
import {
  MoveAdminOnboardingReviewRequest,
  MoveDriverOnboardingStatusDto,
} from './admin-move-onboarding.models';
import { MoveDriverFilters, MoveDriverProfileDto } from './admin-move.models';
import { AdminMoveService } from './admin-move.service';
import { ApiResponse } from './api-response.models';

export type MoveOnboardingReviewInput = Omit<MoveAdminOnboardingReviewRequest, 'rowVersion'>;

@Injectable({ providedIn: 'root' })
export class MoveOnboardingStore {
  readonly #driversApi = inject(AdminMoveService);
  readonly #onboardingApi = inject(AdminMoveOnboardingService);

  readonly drivers = signal<MoveDriverProfileDto[]>([]);
  readonly listPage = signal(1);
  readonly listPageSize = signal(30);
  readonly listTotal = signal(0);
  readonly listTotalPages = signal(0);
  readonly listLoading = signal(false);
  readonly listError = signal<unknown>(null);

  readonly profile = signal<MoveDriverProfileDto | null>(null);
  readonly onboarding = signal<MoveDriverOnboardingStatusDto | null>(null);
  readonly detailLoading = signal(false);
  readonly detailError = signal<unknown>(null);
  readonly mutating = signal(false);
  readonly conflict = signal(false);
  readonly currentDriverId = computed(() => this.onboarding()?.driverId ?? this.profile()?.id ?? null);

  loadList(filters: MoveDriverFilters = {}): void {
    this.listLoading.set(true);
    this.listError.set(null);
    this.#driversApi
      .getDrivers(filters)
      .pipe(finalize(() => this.listLoading.set(false)))
      .subscribe({
        next: response => {
          try {
            const page = this.requireValue(response);
            this.drivers.set(page.items);
            this.listPage.set(page.page);
            this.listPageSize.set(page.pageSize);
            this.listTotal.set(page.total);
            this.listTotalPages.set(page.totalPages);
          } catch (error) {
            this.listError.set(error);
          }
        },
        error: error => this.listError.set(error),
      });
  }

  loadDetail(driverId: number | string, preserveConflict = false): void {
    this.detailLoading.set(true);
    this.detailError.set(null);
    forkJoin({
      profile: this.#driversApi.getDriverById(driverId),
      onboarding: this.#onboardingApi.getOnboarding(driverId).pipe(
        catchError(error => of({ onboardingError: error }))
      ),
    })
      .pipe(finalize(() => this.detailLoading.set(false)))
      .subscribe({
        next: response => {
          try {
            const profile = this.requireValue(response.profile);
            this.profile.set(profile);
            if ('onboardingError' in response.onboarding) {
              if (profile.onboarding?.driverId === profile.id) {
                this.onboarding.set(profile.onboarding);
              } else {
                this.onboarding.set(null);
                this.detailError.set(response.onboarding.onboardingError);
                return;
              }
            } else {
              this.onboarding.set(this.requireValue(response.onboarding));
            }
            if (!preserveConflict) this.conflict.set(false);
          } catch (error) {
            this.detailError.set(error);
          }
        },
        error: error => this.detailError.set(error),
      });
  }

  reviewIdentity(input: MoveOnboardingReviewInput): void {
    const status = this.requireStatus();
    this.executeReview(
      status.driverId,
      this.#onboardingApi.reviewIdentity(
        status.driverId,
        this.withRowVersion(input, status.identityRowVersion, 'identityRowVersion')
      )
    );
  }

  reviewLicense(input: MoveOnboardingReviewInput): void {
    const status = this.requireStatus();
    const licenseId = this.requirePositiveId(status.currentLicenseId, 'currentLicenseId');
    this.executeReview(
      status.driverId,
      this.#onboardingApi.reviewLicense(
        status.driverId,
        licenseId,
        this.withRowVersion(input, status.licenseRowVersion, 'licenseRowVersion')
      )
    );
  }

  reviewDocument(documentId: number, input: MoveOnboardingReviewInput): void {
    const status = this.requireStatus();
    const item = status.vehicleDocuments?.find(document => document.id === documentId);
    if (!item) throw new RangeError('El documento no pertenece al onboarding cargado.');
    this.executeReview(
      status.driverId,
      this.#onboardingApi.reviewDocument(
        status.driverId,
        documentId,
        this.withRowVersion(input, item.rowVersion, 'document.rowVersion')
      )
    );
  }

  reviewVehicle(input: MoveOnboardingReviewInput): void {
    const status = this.requireStatus();
    const vehicleId = this.requirePositiveId(status.vehicleId, 'vehicleId');
    this.executeReview(
      status.driverId,
      this.#onboardingApi.reviewVehicle(
        status.driverId,
        vehicleId,
        this.withRowVersion(input, status.vehicleRowVersion, 'vehicleRowVersion')
      )
    );
  }

  reviewProfile(input: MoveOnboardingReviewInput): void {
    const status = this.requireStatus();
    this.executeReview(
      status.driverId,
      this.#onboardingApi.reviewProfile(
        status.driverId,
        this.withRowVersion(input, status.profileRowVersion, 'profileRowVersion')
      )
    );
  }

  clearDetail(): void {
    this.profile.set(null);
    this.onboarding.set(null);
    this.detailError.set(null);
    this.conflict.set(false);
  }

  private executeReview(
    driverId: number,
    request: Observable<ApiResponse<MoveDriverOnboardingStatusDto>>
  ): void {
    if (this.mutating()) throw new Error('Ya hay una revisión en curso.');
    this.mutating.set(true);
    this.conflict.set(false);
    request.pipe(finalize(() => this.mutating.set(false))).subscribe({
      next: response => {
        try {
          this.onboarding.set(this.requireValue(response));
        } catch (error) {
          this.detailError.set(error);
        }
      },
      error: error => {
        if (error instanceof HttpErrorResponse && error.status === 409) {
          this.onboarding.set(null);
          this.conflict.set(true);
          this.loadDetail(driverId, true);
          return;
        }
        this.detailError.set(error);
      },
    });
  }

  private requireStatus(): MoveDriverOnboardingStatusDto {
    const status = this.onboarding();
    if (!status) throw new Error('No hay onboarding cargado.');
    return status;
  }

  private withRowVersion(
    input: MoveOnboardingReviewInput,
    rowVersion: string | null | undefined,
    name: string
  ): MoveAdminOnboardingReviewRequest {
    if (!rowVersion) throw new Error(`${name} no está disponible; recarga el detalle.`);
    return { ...input, rowVersion };
  }

  private requirePositiveId(value: number | null | undefined, name: string): number {
    if (!Number.isSafeInteger(value) || (value ?? 0) <= 0) {
      throw new RangeError(`${name} no es un entero positivo.`);
    }
    return value as number;
  }

  private requireValue<T>(response: ApiResponse<T>): T {
    if (response.status === false || response.success === false) {
      throw new Error(response.msg ?? response.message ?? 'La API devolvió un error.');
    }
    const value = response.value ?? response.data;
    if (value == null) throw new Error('La API no devolvió value.');
    return value;
  }
}
