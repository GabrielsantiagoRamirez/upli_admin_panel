import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import {
  MoveDriverFilters,
  MoveDriverProfileDto,
  MoveDriverReviewRequest,
  MoveDocumentDto,
  MoveFareConfigDto,
  MoveFareSetActiveRequest,
  MoveFareUpsertRequest,
  MoveItemReviewRequest,
  MoveKidsEligibilityRequest,
  PagedResponse,
  MoveVehicleDto,
} from './admin-move.models';

@Injectable({
  providedIn: 'root',
})
export class AdminMoveService {
  #http = inject(HttpClient);

  // --- TARIFAS ---
  getFares(countryCode?: string) {
    return this.#http.get<ApiResponse<MoveFareConfigDto[]>>(buildApiUrl('v1/admin/move/fares'), {
      params: this.toParams({ countryCode }),
    });
  }

  upsertFare(payload: MoveFareUpsertRequest) {
    return this.#http.post<ApiResponse<MoveFareConfigDto>>(buildApiUrl('v1/admin/move/fares'), payload);
  }

  setFareActive(id: number | string, payload: MoveFareSetActiveRequest) {
    return this.#http.patch<ApiResponse<MoveFareConfigDto>>(
      buildApiUrl(`v1/admin/move/fares/${id}/active`),
      payload
    );
  }

  // --- CONDUCTORES ---
  getDrivers(filters: MoveDriverFilters = {}) {
    return this.#http.get<ApiResponse<PagedResponse<MoveDriverProfileDto>>>(buildApiUrl('v1/admin/move/drivers'), {
      params: this.toParams(filters),
    });
  }

  getDriverById(driverId: number | string) {
    this.assertPositiveId(driverId, 'driverId');
    return this.#http.get<ApiResponse<MoveDriverProfileDto>>(
      buildApiUrl(`v1/admin/move/drivers/${driverId}`)
    );
  }

  reviewDriver(driverId: number | string, payload: MoveDriverReviewRequest) {
    this.assertPositiveId(driverId, 'driverId');
    this.assertDriverReview(payload);
    return this.#http.post<ApiResponse<MoveDriverProfileDto>>(
      buildApiUrl(`v1/admin/move/drivers/${driverId}/review`),
      payload
    );
  }

  setKidsEligibility(driverId: number | string, payload: MoveKidsEligibilityRequest) {
    this.assertPositiveId(driverId, 'driverId');
    this.assertKidsEligibility(payload);
    return this.#http.post<ApiResponse<MoveDriverProfileDto>>(
      buildApiUrl(`v1/admin/move/drivers/${driverId}/kids-eligibility`),
      payload
    );
  }

  reviewLegacyDocument(documentId: number | string, payload: MoveItemReviewRequest) {
    this.assertPositiveId(documentId, 'documentId');
    this.assertLegacyItemReview(payload);
    return this.#http.post<ApiResponse<MoveDocumentDto>>(
      buildApiUrl(`v1/admin/move/drivers/documents/${documentId}/review`),
      payload
    );
  }

  /** @deprecated Usar reviewLegacyDocument para no confundir documentos legacy con documentos v2. */
  reviewDocument(documentId: number | string, payload: MoveItemReviewRequest) {
    return this.reviewLegacyDocument(documentId, payload);
  }

  reviewVehicle(vehicleId: number | string, payload: MoveItemReviewRequest) {
    this.assertPositiveId(vehicleId, 'vehicleId');
    this.assertLegacyItemReview(payload);
    return this.#http.post<ApiResponse<MoveVehicleDto>>(
      buildApiUrl(`v1/admin/move/drivers/vehicles/${vehicleId}/review`),
      payload
    );
  }

  private toParams(filters: Record<string, string | number | undefined>): HttpParams {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        params = params.set(key, String(value));
      }
    });
    return params;
  }

  private assertPositiveId(value: number | string, name: string): void {
    const parsed = typeof value === 'number' ? value : Number(value);
    if (!Number.isSafeInteger(parsed) || parsed <= 0) {
      throw new RangeError(`${name} debe ser un entero positivo.`);
    }
  }

  private assertDriverReview(payload: MoveDriverReviewRequest): void {
    if (!payload || !['approve', 'reject', 'suspend', 'block', 'reactivate'].includes(payload.action)) {
      throw new TypeError('La revisión del conductor no es válida.');
    }
    const reason = payload.reason?.trim() ?? '';
    if (reason.length > 600) throw new RangeError('reason no puede superar 600 caracteres.');
    if (['reject', 'suspend', 'block'].includes(payload.action) && !reason) {
      throw new TypeError('reason es obligatorio para esta acción.');
    }
    if (payload.rowVersion != null) this.assertRowVersion(payload.rowVersion);
  }

  private assertKidsEligibility(payload: MoveKidsEligibilityRequest): void {
    if (!payload || typeof payload.isKidsEligible !== 'boolean') {
      throw new TypeError('La solicitud de elegibilidad Kids no es válida.');
    }
    if ((payload.reason?.trim().length ?? 0) > 600) {
      throw new RangeError('reason no puede superar 600 caracteres.');
    }
  }

  private assertLegacyItemReview(payload: MoveItemReviewRequest): void {
    if (!payload || !['approve', 'reject'].includes(payload.action)) {
      throw new TypeError('La revisión legacy no es válida.');
    }
    if ((payload.notes?.trim().length ?? 0) > 600) {
      throw new RangeError('notes no puede superar 600 caracteres.');
    }
    if (payload.rowVersion != null) this.assertRowVersion(payload.rowVersion);
  }

  private assertRowVersion(rowVersion: string): void {
    if (!/^[A-Za-z0-9+/]{11}=$/.test(rowVersion)) {
      throw new TypeError('rowVersion debe ser base64 válido de exactamente 8 bytes.');
    }
  }
}
