import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AdminMoveService } from '../../../core/admin-api/admin-move.service';
import { extractApiItems } from '../../../core/admin-api/admin-list.util';
import {
  MoveFareBand,
  MoveFareCalculateRequest,
  MoveFareCalculateResult,
  MoveFareConfigDto,
  MoveFareUpsertRequest,
} from '../../../core/admin-api/admin-move.models';
import {
  MOVE_VEHICLE_CATEGORY_OPTIONS,
  formatPct,
  moveVehicleCategoryLabel,
} from '../../../core/admin-api/move-status.util';
import { formatAdminMoney } from '../../../core/admin-api/content-status.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-move-fares',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './move-fares.component.html',
  styleUrl: './move-fares.component.scss',
})
export class MoveFaresComponent implements OnInit {
  #api = inject(AdminMoveService);
  #errors = inject(ApiErrorService);
  #alert = inject(AlertService);

  readonly categoryOptions = MOVE_VEHICLE_CATEGORY_OPTIONS;
  readonly categoryLabel = moveVehicleCategoryLabel;
  readonly formatPct = formatPct;
  readonly formatMoney = formatAdminMoney;

  loading = signal(false);
  saving = signal(false);
  error = signal('');
  fares = signal<MoveFareConfigDto[]>([]);

  filterCountry = 'CO';
  showEditor = signal(false);
  editingId = signal<number | string | null>(null);

  form: MoveFareUpsertRequest = this.emptyForm();

  // Vista previa
  preview: MoveFareCalculateRequest = {
    countryCode: 'CO',
    city: null,
    vehicleCategory: 2,
    distanceKm: 8,
    durationMinutes: 15,
    waitMinutes: 0,
    isNight: false,
    isRain: false,
    isAirport: false,
    highDemandPct: 0,
  };
  previewLoading = signal(false);
  previewResult = signal<MoveFareCalculateResult | null>(null);
  previewError = signal('');

  editorTitle = computed(() => (this.editingId() ? 'Editar tarifa' : 'Nueva tarifa'));

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.#api
      .getFares(this.filterCountry)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response) => {
          if (response.status === false && response.success === false) {
            this.error.set(response.msg ?? response.message ?? 'No se pudieron cargar las tarifas.');
            this.fares.set([]);
            return;
          }
          this.fares.set(extractApiItems<MoveFareConfigDto>(response));
        },
        error: (err) => this.error.set(this.#errors.getErrorMessage(err)),
      });
  }

  newFare(): void {
    this.editingId.set(null);
    this.form = this.emptyForm();
    this.form.countryCode = this.filterCountry || 'CO';
    this.showEditor.set(true);
  }

  editFare(fare: MoveFareConfigDto): void {
    this.editingId.set(fare.id ?? null);
    this.form = {
      countryCode: fare.countryCode,
      city: fare.city ?? null,
      vehicleCategory: fare.vehicleCategory,
      currency: fare.currency,
      baseFare: fare.baseFare,
      waitMinuteRate: fare.waitMinuteRate,
      airportSurcharge: fare.airportSurcharge,
      nightSurchargePct: fare.nightSurchargePct,
      rainSurchargePct: fare.rainSurchargePct,
      highDemandMinPct: fare.highDemandMinPct,
      highDemandMaxPct: fare.highDemandMaxPct,
      commissionPct: fare.commissionPct,
      cashbackPct: fare.cashbackPct,
      minOfferPct: fare.minOfferPct,
      maxOfferPct: fare.maxOfferPct,
      maxCounterOffers: fare.maxCounterOffers,
      responseSeconds: fare.responseSeconds,
      requestExpirySeconds: fare.requestExpirySeconds,
      roundingUnit: fare.roundingUnit,
      isActive: fare.isActive,
      bands: (fare.bands ?? []).map((b) => ({ fromKm: b.fromKm, toKm: b.toKm, perKm: b.perKm })),
    };
    if (this.form.bands.length === 0) this.addBand();
    this.showEditor.set(true);
  }

  closeEditor(): void {
    this.showEditor.set(false);
    this.editingId.set(null);
  }

  addBand(): void {
    const last = this.form.bands[this.form.bands.length - 1];
    const fromKm = last ? Number(last.toKm ?? last.fromKm) || 0 : 0;
    this.form.bands.push({ fromKm, toKm: null, perKm: 0 });
  }

  removeBand(index: number): void {
    this.form.bands.splice(index, 1);
  }

  /** Valida que las bandas sean contiguas y crecientes; la última puede tener toKm null. */
  private validateBands(bands: MoveFareBand[]): string {
    if (!bands.length) return 'Agrega al menos una banda de distancia.';
    for (let i = 0; i < bands.length; i++) {
      const band = bands[i];
      const isLast = i === bands.length - 1;
      const from = Number(band.fromKm);
      const to = band.toKm === null || band.toKm === undefined || String(band.toKm) === '' ? null : Number(band.toKm);
      if (!Number.isFinite(from) || from < 0) return `Banda ${i + 1}: "desde" inválido.`;
      if (!Number.isFinite(Number(band.perKm)) || Number(band.perKm) < 0) return `Banda ${i + 1}: "$/km" inválido.`;
      if (!isLast && to === null) return `Banda ${i + 1}: solo la última banda puede quedar abierta (sin "hasta").`;
      if (to !== null && to <= from) return `Banda ${i + 1}: "hasta" debe ser mayor que "desde".`;
      if (i > 0) {
        const prevTo = bands[i - 1].toKm;
        if (prevTo === null || Number(prevTo) !== from) return `Banda ${i + 1}: debe iniciar donde termina la anterior (contigua).`;
      }
    }
    return '';
  }

  save(): void {
    const bandError = this.validateBands(this.form.bands);
    if (bandError) {
      this.#alert.displayError(bandError);
      return;
    }
    if (!this.form.countryCode?.trim()) {
      this.#alert.displayError('El país (countryCode) es obligatorio.');
      return;
    }
    if (!this.form.currency?.trim()) {
      this.#alert.displayError('La moneda (currency) es obligatoria.');
      return;
    }

    const payload: MoveFareUpsertRequest = {
      ...this.form,
      city: this.form.city?.trim() ? this.form.city.trim() : null,
      bands: this.form.bands.map((b) => ({
        fromKm: Number(b.fromKm),
        toKm: b.toKm === null || b.toKm === undefined || String(b.toKm) === '' ? null : Number(b.toKm),
        perKm: Number(b.perKm),
      })),
    };

    this.saving.set(true);
    this.#api
      .upsertFare(payload)
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (response) => {
          if (response.status === false && response.success === false) {
            this.#alert.displayError(response.msg ?? response.message ?? 'No se pudo guardar la tarifa.');
            return;
          }
          this.#alert.displaySuccess('Tarifa guardada correctamente.');
          this.closeEditor();
          this.load();
        },
        error: (err) => this.#alert.displayError(this.#errors.getErrorMessage(err)),
      });
  }

  toggleActive(fare: MoveFareConfigDto): void {
    if (fare.id === undefined || fare.id === null) return;
    const next = !fare.isActive;
    this.#api.setFareActive(fare.id, { isActive: next }).subscribe({
      next: () => {
        this.#alert.displaySuccess(next ? 'Tarifa activada.' : 'Tarifa desactivada.');
        this.load();
      },
      error: (err) => this.#alert.displayError(this.#errors.getErrorMessage(err)),
    });
  }

  runPreview(): void {
    this.previewLoading.set(true);
    this.previewError.set('');
    this.previewResult.set(null);
    const payload: MoveFareCalculateRequest = {
      ...this.preview,
      city: this.preview.city?.trim() ? this.preview.city.trim() : null,
      vehicleCategory: Number(this.preview.vehicleCategory),
      distanceKm: Number(this.preview.distanceKm),
    };
    this.#api
      .calculateFare(payload)
      .pipe(finalize(() => this.previewLoading.set(false)))
      .subscribe({
        next: (response) => {
          const value = (response.value ?? response.data ?? null) as MoveFareCalculateResult | null;
          this.previewResult.set(value);
          if (!value) this.previewError.set(response.msg ?? response.message ?? 'Sin resultado.');
        },
        error: (err) => this.previewError.set(this.#errors.getErrorMessage(err)),
      });
  }

  bandLabel(band: MoveFareBand): string {
    const to = band.toKm === null || band.toKm === undefined ? '∞' : `${band.toKm}`;
    return `${band.fromKm}–${to} km`;
  }

  private emptyForm(): MoveFareUpsertRequest {
    return {
      countryCode: 'CO',
      city: null,
      vehicleCategory: 2,
      currency: 'COP',
      baseFare: 3000,
      waitMinuteRate: 100,
      airportSurcharge: 0,
      nightSurchargePct: 0.15,
      rainSurchargePct: 0.1,
      highDemandMinPct: 0.1,
      highDemandMaxPct: 0.4,
      commissionPct: 0.09,
      cashbackPct: 0.03,
      minOfferPct: -0.2,
      maxOfferPct: 0.3,
      maxCounterOffers: 3,
      responseSeconds: 20,
      requestExpirySeconds: 120,
      roundingUnit: 50,
      isActive: true,
      bands: [
        { fromKm: 0, toKm: 5, perKm: 1300 },
        { fromKm: 5, toKm: 15, perKm: 1200 },
        { fromKm: 15, toKm: null, perKm: 1100 },
      ],
    };
  }
}
