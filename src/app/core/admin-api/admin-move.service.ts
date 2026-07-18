import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse, PagedResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import {
  MoveDriverFilters,
  MoveDriverProfileDto,
  MoveDriverReviewRequest,
  MoveFareConfigDto,
  MoveFareSetActiveRequest,
  MoveFareUpsertRequest,
  MoveItemReviewRequest,
  MoveKidsEligibilityRequest,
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
    return this.#http.get<ApiResponse<MoveDriverProfileDto>>(
      buildApiUrl(`v1/admin/move/drivers/${driverId}`)
    );
  }

  reviewDriver(driverId: number | string, payload: MoveDriverReviewRequest) {
    return this.#http.post<ApiResponse<MoveDriverProfileDto>>(
      buildApiUrl(`v1/admin/move/drivers/${driverId}/review`),
      payload
    );
  }

  setKidsEligibility(driverId: number | string, payload: MoveKidsEligibilityRequest) {
    return this.#http.post<ApiResponse<MoveDriverProfileDto>>(
      buildApiUrl(`v1/admin/move/drivers/${driverId}/kids-eligibility`),
      payload
    );
  }

  reviewDocument(documentId: number | string, payload: MoveItemReviewRequest) {
    return this.#http.post<ApiResponse<unknown>>(
      buildApiUrl(`v1/admin/move/drivers/documents/${documentId}/review`),
      payload
    );
  }

  reviewVehicle(vehicleId: number | string, payload: MoveItemReviewRequest) {
    return this.#http.post<ApiResponse<unknown>>(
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
}
