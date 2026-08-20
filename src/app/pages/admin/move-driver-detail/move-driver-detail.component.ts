import { CommonModule, Location } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminMoveService } from '../../../core/admin-api/admin-move.service';
import {
  MoveDocumentStatus,
  MoveDriverStatus,
} from '../../../core/admin-api/admin-move.models';
import {
  MoveDriverOnboardingStatusDto,
  MoveOnboardingReviewAction,
  MoveOnboardingReviewItemDto,
  MoveOnboardingStageDto,
  MoveVehicleDocumentTypeV2,
} from '../../../core/admin-api/admin-move-onboarding.models';
import { MoveOnboardingStore } from '../../../core/admin-api/move-onboarding.store';
import {
  moveDocumentStatusLabel,
  moveDocumentTypeLabel,
} from '../../../core/admin-api/move-status.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { isApiFailure } from '../../../core/admin-api/api-response.models';
import { AlertService } from '../../../services/alert.service';
import {
  MoveConflictBannerComponent,
  MoveExpiryBadgeComponent,
  MoveMissingReasonsComponent,
  MoveProgressComponent,
  MoveReviewDialogComponent,
  MoveReviewSubject,
  MoveReviewSubmission,
  MoveStatusChipComponent,
  SecureMoveMediaViewerComponent,
} from '../../../shared/move-review';

type DetailTab = 'summary' | 'identity' | 'license' | 'vehicle' | 'documents' | 'operations' | 'kids';
type DetailState =
  | 'initial'
  | 'loading'
  | 'success'
  | 'forbidden'
  | 'notFound'
  | 'conflict'
  | 'validation'
  | 'rateLimited'
  | 'offline'
  | 'error';

const TABS: readonly DetailTab[] = [
  'summary', 'identity', 'license', 'vehicle', 'documents', 'operations', 'kids',
];

const CORRECTION_FIELDS: Record<MoveReviewSubject, readonly string[]> = {
  identity: [
    'identity.firstNames',
    'identity.lastNames',
    'identity.documentType',
    'identity.documentNumber',
    'identity.countryCode',
    'identity.city',
    'identity.email',
    'identity.birthDate',
    'identity.selfieMediaAssetId',
    'identity.acceptMoveTerms',
  ],
  license: [
    'license.number',
    'license.class',
    'license.expiresAt',
    'license.frontMediaAssetId',
    'license.backMediaAssetId',
    'license.experienceYears',
  ],
  document: ['vehicle.documents.mediaAssetId', 'vehicle.documents.expiresAt'],
  vehicle: [
    'vehicle.physicalType',
    'vehicle.serviceCategory',
    'vehicle.brand',
    'vehicle.model',
    'vehicle.year',
    'vehicle.color',
    'vehicle.plate',
    'vehicle.passengerCapacity',
    'vehicle.vin',
    'vehicle.photos',
  ],
  profile: [
    'identity.firstNames',
    'identity.lastNames',
    'identity.documentType',
    'identity.documentNumber',
    'identity.countryCode',
    'identity.city',
    'identity.email',
    'identity.birthDate',
    'identity.selfieMediaAssetId',
    'identity.acceptMoveTerms',
    'license.number',
    'license.class',
    'license.expiresAt',
    'license.frontMediaAssetId',
    'license.backMediaAssetId',
    'license.experienceYears',
    'vehicle.physicalType',
    'vehicle.serviceCategory',
    'vehicle.brand',
    'vehicle.model',
    'vehicle.year',
    'vehicle.color',
    'vehicle.plate',
    'vehicle.passengerCapacity',
    'vehicle.vin',
    'vehicle.documents',
    'vehicle.photos',
    'operations.payoutMethod',
    'operations.emergencyName',
    'operations.emergencyPhone',
    'operations.emergencyRelationship',
    'operations.languages',
    'operations.services',
  ],
};

@Component({
  selector: 'app-move-driver-detail',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MoveConflictBannerComponent,
    MoveExpiryBadgeComponent,
    MoveMissingReasonsComponent,
    MoveProgressComponent,
    MoveReviewDialogComponent,
    MoveStatusChipComponent,
    SecureMoveMediaViewerComponent,
  ],
  templateUrl: './move-driver-detail.component.html',
  styleUrl: './move-driver-detail.component.scss',
})
export class MoveDriverDetailComponent implements OnInit, OnDestroy {
  readonly #route = inject(ActivatedRoute);
  readonly #router = inject(Router);
  readonly #api = inject(AdminMoveService);
  readonly #errors = inject(ApiErrorService);
  readonly #alert = inject(AlertService);
  readonly #location = inject(Location);
  readonly store = inject(MoveOnboardingStore);

  readonly documentStatusLabel = moveDocumentStatusLabel;
  readonly documentTypeLabel = moveDocumentTypeLabel;
  readonly tabs = TABS;
  readonly tabLabels: Record<DetailTab, string> = {
    summary: 'Resumen',
    identity: 'Identidad',
    license: 'Licencia',
    vehicle: 'Vehículo',
    documents: 'Documentos',
    operations: 'Operations / Wallet',
    kids: 'Kids',
  };

  readonly driverId = signal<number | null>(null);
  readonly activeTab = signal<DetailTab>('summary');
  readonly validationMessage = signal('');
  readonly legacyBusy = signal(false);
  readonly dialogOpen = signal(false);
  readonly dialogSubject = signal<MoveReviewSubject>('identity');
  readonly dialogDocumentId = signal<number | null>(null);
  readonly dialogTitle = signal('Revisar onboarding MOVE');
  readonly legacyBlockReason = signal('');
  kidsReason = '';

  readonly profile = computed(() => {
    const profile = this.store.profile();
    return profile?.id === this.driverId() ? profile : null;
  });

  readonly onboarding = computed(() => {
    const driverId = this.driverId();
    const canonical = this.store.onboarding();
    if (this.isSafeOnboarding(canonical, driverId)) return canonical;
    const embedded = this.profile()?.onboarding;
    return this.isSafeOnboarding(embedded, driverId) ? embedded : null;
  });

  readonly state = computed<DetailState>(() => {
    if (this.validationMessage()) return 'validation';
    if (this.store.conflict()) return 'conflict';
    if (this.store.detailLoading()) return 'loading';
    const error = this.store.detailError();
    if (error) return this.classifyError(error);
    return this.profile() && this.onboarding() ? 'success' : 'initial';
  });

  readonly message = computed(() => {
    if (this.validationMessage()) return this.validationMessage();
    const error = this.store.detailError();
    return error ? this.#errors.getErrorMessage(error) : '';
  });

  readonly busy = computed(() => this.store.mutating() || this.legacyBusy());
  readonly isApproved = computed(() => Number(this.profile()?.status) === MoveDriverStatus.Approved);
  readonly isPendingReview = computed(() =>
    Number(this.profile()?.status) === MoveDriverStatus.PendingReview
  );
  readonly isSuspended = computed(() =>
    Number(this.profile()?.status) === MoveDriverStatus.Suspended
  );
  readonly canApproveProfile = computed(() => {
    const profile = this.profile();
    const onboarding = this.onboarding();
    if (!profile || !onboarding || Number(profile.status) !== MoveDriverStatus.PendingReview) return false;
    if ((onboarding.missing?.length ?? 0) > 0 || (onboarding.reasons?.length ?? 0) > 0) return false;
    if (!onboarding.identityRowVersion || !onboarding.licenseRowVersion || !onboarding.vehicleRowVersion) return false;
    const documents = onboarding.vehicleDocuments ?? [];
    return documents.length > 0 && documents.every(item =>
      Number(item.status) === MoveDocumentStatus.Approved && !this.isExpired(item.expiresAt)
    );
  });

  constructor() {
    effect(() => {
      if (this.store.conflict()) this.closeReview();
    });
  }

  ngOnInit(): void {
    const rawId = this.#route.snapshot.paramMap.get('driverId')
      ?? this.#route.snapshot.paramMap.get('id');
    const parsed = Number(rawId);
    if (!Number.isSafeInteger(parsed) || parsed <= 0) {
      this.validationMessage.set('El identificador del conductor debe ser un entero positivo.');
      return;
    }

    this.driverId.set(parsed);
    const queryTab = this.#route.snapshot.queryParamMap.get('tab');
    this.activeTab.set(this.normalizeTab(queryTab));
    this.load();
  }

  load(): void {
    const driverId = this.driverId();
    if (!driverId) return;
    this.validationMessage.set('');
    this.dialogOpen.set(false);
    this.store.clearDetail();
    this.store.loadDetail(driverId);
  }

  goBack(): void {
    this.#location.back();
  }

  selectTab(tab: DetailTab): void {
    this.activeTab.set(tab);
    void this.#router.navigate([], {
      relativeTo: this.#route,
      queryParams: { tab },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  openReview(subject: MoveReviewSubject, documentId: number | null = null): void {
    if (this.busy()) return;
    this.dialogSubject.set(subject);
    this.dialogDocumentId.set(documentId);
    if (subject === 'profile' && this.dialogActions().length === 0) {
      this.validationMessage.set('No hay acciones de perfil disponibles para el estado actual.');
      return;
    }
    this.dialogTitle.set({
      identity: 'Revisar identidad',
      license: 'Revisar licencia',
      document: 'Revisar documento v2',
      vehicle: 'Revisar vehículo',
      profile: 'Revisar perfil',
    }[subject]);
    this.dialogOpen.set(true);
  }

  closeReview(): void {
    this.dialogOpen.set(false);
    this.dialogDocumentId.set(null);
  }

  dialogRowVersion(): string | null | undefined {
    const onboarding = this.onboarding();
    switch (this.dialogSubject()) {
      case 'identity': return onboarding?.identityRowVersion;
      case 'license': return onboarding?.licenseRowVersion;
      case 'vehicle': return onboarding?.vehicleRowVersion;
      case 'profile': return onboarding?.profileRowVersion;
      case 'document':
        return onboarding?.vehicleDocuments?.find(item => item.id === this.dialogDocumentId())?.rowVersion;
    }
  }

  correctionFields(): readonly string[] {
    return CORRECTION_FIELDS[this.dialogSubject()];
  }

  dialogActions(): readonly MoveOnboardingReviewAction[] {
    if (this.dialogSubject() !== 'profile') {
      if (this.dialogSubject() === 'document') {
        const document = this.onboarding()?.vehicleDocuments
          ?.find(item => item.id === this.dialogDocumentId());
        if (document && this.isDocumentExpired(document)) {
          return ['reject', 'request-correction'];
        }
      }
      return ['approve', 'reject', 'request-correction'];
    }
    return this.profileActions();
  }

  profileActions(): readonly MoveOnboardingReviewAction[] {
    const status = Number(this.profile()?.status);
    if (status === MoveDriverStatus.PendingReview) {
      return ['approve', 'reject', 'request-correction'];
    }
    if (status === MoveDriverStatus.Approved) return ['suspend'];
    if (status === MoveDriverStatus.Suspended) return ['reactivate'];
    return [];
  }

  submitReview(submission: MoveReviewSubmission): void {
    if (this.busy()) return;
    const subject = this.dialogSubject();
    const documentId = this.dialogDocumentId();
    const allowed = CORRECTION_FIELDS[subject];
    if (submission.action === 'request-correction'
      && (submission.correctionFields ?? []).some(field => !allowed.includes(field))) {
      this.validationMessage.set('La solicitud contiene un campo de corrección no permitido.');
      this.closeReview();
      return;
    }
    if (!this.profileActionAllowed(submission.action)) {
      this.validationMessage.set('La acción de perfil no está habilitada para el estado actual.');
      this.closeReview();
      return;
    }
    if (subject === 'document' && submission.action === 'approve') {
      const document = this.onboarding()?.vehicleDocuments?.find(item => item.id === documentId);
      if (!document || this.isDocumentExpired(document)) {
        this.validationMessage.set('Un documento vencido no puede aprobarse.');
        this.closeReview();
        return;
      }
    }

    const input = {
      action: submission.action,
      reason: submission.reason,
      correctionFields: submission.correctionFields,
    };
    this.closeReview();
    try {
      switch (subject) {
        case 'identity': this.store.reviewIdentity(input); break;
        case 'license': this.store.reviewLicense(input); break;
        case 'vehicle': this.store.reviewVehicle(input); break;
        case 'profile': this.store.reviewProfile(input); break;
        case 'document': {
          if (!documentId) throw new Error('No hay documento v2 seleccionado.');
          this.store.reviewDocument(documentId, input);
          break;
        }
      }
    } catch (error) {
      this.store.detailError.set(error);
    }
  }

  blockDriver(): void {
    const driverId = this.driverId();
    const rowVersion = this.onboarding()?.profileRowVersion;
    const reason = this.legacyBlockReason().trim();
    if (!driverId || this.busy()) return;
    if (!reason) {
      this.#alert.displayError('Indica el motivo del bloqueo.');
      return;
    }
    if (!rowVersion) {
      this.#alert.displayError('La versión actual del perfil no está disponible. Recarga el detalle.');
      return;
    }
    if (!window.confirm('Confirma el bloqueo del perfil mediante la operación legacy compatible.')) return;

    this.legacyBusy.set(true);
    this.#api.reviewDriver(driverId, { action: 'block', reason, rowVersion })
      .pipe(finalize(() => this.legacyBusy.set(false)))
      .subscribe({
        next: response => {
          if (isApiFailure(response)) {
            this.store.detailError.set(new Error(response.msg ?? response.message ?? 'No se pudo bloquear.'));
            return;
          }
          this.legacyBlockReason.set('');
          this.#alert.displaySuccess('Conductor bloqueado.');
          this.load();
        },
        error: error => this.handleLegacyMutationError(error),
      });
  }

  setKidsEligibility(enabled: boolean): void {
    if (enabled && !this.isApproved()) {
      this.#alert.displayError('El conductor debe estar Aprobado antes de habilitarlo para viajes Kids.');
      return;
    }
    if (!this.kidsReason.trim()) {
      this.#alert.displayError('Indica el motivo de la decisión de elegibilidad Kids.');
      return;
    }
    const driverId = this.driverId();
    if (!driverId || this.busy()) return;
    if (!window.confirm(
      `${enabled ? 'Habilitar' : 'Deshabilitar'} Kids. Esta decisión no reemplaza la revisión de identidad, licencia ni documentos.`
    )) return;
    this.legacyBusy.set(true);
    this.#api
      .setKidsEligibility(driverId, { isKidsEligible: enabled, reason: this.kidsReason.trim() || undefined })
      .pipe(finalize(() => this.legacyBusy.set(false)))
      .subscribe({
        next: response => {
          if (isApiFailure(response)) {
            this.#alert.displayError(response.msg ?? response.message ?? 'No se pudo actualizar la habilitación Kids.');
            return;
          }
          this.#alert.displaySuccess(enabled ? 'Conductor habilitado para viajes Kids.' : 'Conductor deshabilitado para viajes Kids.');
          this.kidsReason = '';
          this.load();
        },
        error: error => this.handleLegacyMutationError(error),
      });
  }

  documentTypeLabelV2(type: number): string {
    return {
      [MoveVehicleDocumentTypeV2.Registration]: 'Registro',
      [MoveVehicleDocumentTypeV2.Insurance]: 'Seguro',
      [MoveVehicleDocumentTypeV2.TechnicalInspection]: 'Inspección técnica',
      [MoveVehicleDocumentTypeV2.TaxiAuthorization]: 'Autorización Taxi',
    }[type] ?? `Tipo desconocido (${type})`;
  }

  documentStatus(status: number): string {
    return this.documentStatusLabel(status);
  }

  isDocumentExpired(document: MoveOnboardingReviewItemDto): boolean {
    return Number(document.status) === MoveDocumentStatus.Expired || this.isExpired(document.expiresAt);
  }

  stageFor(name: 'Identity' | 'License' | 'VehicleAndOperations'): MoveOnboardingStageDto | null {
    return this.onboarding()?.stages?.find(stage =>
      stage.name.replace(/[\s_-]/g, '').toLowerCase() === name.toLowerCase()
    ) ?? null;
  }

  ngOnDestroy(): void {
    this.store.clearDetail();
  }

  private normalizeTab(value: string | null): DetailTab {
    const normalized = value === 'profile' ? 'summary' : value;
    return TABS.includes(normalized as DetailTab) ? normalized as DetailTab : 'summary';
  }

  private isSafeOnboarding(
    value: MoveDriverOnboardingStatusDto | null | undefined,
    driverId: number | null
  ): value is MoveDriverOnboardingStatusDto {
    return !!value && !!driverId && Number.isSafeInteger(value.driverId) && value.driverId === driverId;
  }

  private classifyError(error: unknown): DetailState {
    if (!(error instanceof HttpErrorResponse)) return 'error';
    if (error.status === 0) return 'offline';
    if (error.status === 400 || error.status === 422) return 'validation';
    if (error.status === 403) return 'forbidden';
    if (error.status === 404) return 'notFound';
    if (error.status === 409) return 'conflict';
    if (error.status === 429) return 'rateLimited';
    return 'error';
  }

  private profileActionAllowed(action: MoveReviewSubmission['action']): boolean {
    if (this.dialogSubject() !== 'profile') return true;
    if (!this.dialogActions().includes(action)) return false;
    return action !== 'approve' || this.canApproveProfile();
  }

  private isExpired(value: string | null | undefined): boolean {
    if (!value) return false;
    const date = new Date(value);
    return !Number.isNaN(date.getTime()) && date.getTime() <= Date.now();
  }

  private handleLegacyMutationError(error: unknown): void {
    this.closeReview();
    if (error instanceof HttpErrorResponse && error.status === 409) {
      this.store.onboarding.set(null);
      this.store.conflict.set(true);
      const driverId = this.driverId();
      if (driverId) this.store.loadDetail(driverId, true);
      return;
    }
    this.store.detailError.set(error);
    this.#alert.displayError(this.#errors.getErrorMessage(error));
  }
}
