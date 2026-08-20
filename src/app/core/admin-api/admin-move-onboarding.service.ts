import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import {
  MoveAdminOnboardingReviewRequest,
  MoveDriverOnboardingStatusDto,
  MoveOnboardingReviewAction,
} from './admin-move-onboarding.models';
import { buildApiUrl } from './api-url.util';

type ReviewSubject = 'identity' | 'license' | 'document' | 'vehicle' | 'profile';

@Injectable({ providedIn: 'root' })
export class AdminMoveOnboardingService {
  readonly #http = inject(HttpClient);

  getOnboarding(driverId: number | string) {
    this.assertPositiveId(driverId, 'driverId');
    return this.#http.get<ApiResponse<MoveDriverOnboardingStatusDto>>(this.onboardingUrl(driverId));
  }

  reviewIdentity(driverId: number | string, payload: MoveAdminOnboardingReviewRequest) {
    return this.review(driverId, 'identity', payload, 'identity/review');
  }

  reviewLicense(
    driverId: number | string,
    licenseId: number | string,
    payload: MoveAdminOnboardingReviewRequest
  ) {
    this.assertPositiveId(licenseId, 'licenseId');
    return this.review(driverId, 'license', payload, `licenses/${licenseId}/review`);
  }

  reviewDocument(
    driverId: number | string,
    documentId: number | string,
    payload: MoveAdminOnboardingReviewRequest
  ) {
    this.assertPositiveId(documentId, 'documentId');
    return this.review(driverId, 'document', payload, `documents/${documentId}/review`);
  }

  reviewVehicle(
    driverId: number | string,
    vehicleId: number | string,
    payload: MoveAdminOnboardingReviewRequest
  ) {
    this.assertPositiveId(vehicleId, 'vehicleId');
    return this.review(driverId, 'vehicle', payload, `vehicles/${vehicleId}/review`);
  }

  reviewProfile(driverId: number | string, payload: MoveAdminOnboardingReviewRequest) {
    return this.review(driverId, 'profile', payload, 'profile/review');
  }

  private review(
    driverId: number | string,
    subject: ReviewSubject,
    payload: MoveAdminOnboardingReviewRequest,
    suffix: string
  ) {
    this.assertPositiveId(driverId, 'driverId');
    this.assertReviewRequest(subject, payload);
    return this.#http.post<ApiResponse<MoveDriverOnboardingStatusDto>>(
      `${this.onboardingUrl(driverId)}/${suffix}`,
      payload
    );
  }

  private onboardingUrl(driverId: number | string): string {
    return buildApiUrl(`v1/admin/move/drivers/${driverId}/onboarding`);
  }

  private assertPositiveId(value: number | string, name: string): void {
    const parsed = typeof value === 'number' ? value : Number(value);
    if (!Number.isSafeInteger(parsed) || parsed <= 0) {
      throw new RangeError(`${name} debe ser un entero positivo.`);
    }
  }

  private assertReviewRequest(subject: ReviewSubject, payload: MoveAdminOnboardingReviewRequest): void {
    if (!payload || !this.validActions(subject).includes(payload.action)) {
      throw new TypeError(`La acción no es válida para ${subject}.`);
    }

    const reason = payload.reason?.trim() ?? '';
    if (reason.length > 600) throw new RangeError('reason no puede superar 600 caracteres.');
    if (['reject', 'request-correction', 'suspend'].includes(payload.action) && !reason) {
      throw new TypeError('reason es obligatorio para esta acción.');
    }

    if (
      payload.action === 'request-correction' &&
      (!Array.isArray(payload.correctionFields) ||
        payload.correctionFields.length === 0 ||
        payload.correctionFields.some(field => typeof field !== 'string' || !field.trim()))
    ) {
      throw new TypeError('correctionFields es obligatorio para solicitar corrección.');
    }

    if (
      payload.correctionFields != null &&
      (!Array.isArray(payload.correctionFields) ||
        payload.correctionFields.some(field => typeof field !== 'string' || !field.trim()))
    ) {
      throw new TypeError('correctionFields no es válido.');
    }

    if (!/^[A-Za-z0-9+/]{11}=$/.test(payload.rowVersion)) {
      throw new TypeError('rowVersion debe ser base64 válido de exactamente 8 bytes.');
    }
  }

  private validActions(subject: ReviewSubject): readonly MoveOnboardingReviewAction[] {
    return subject === 'profile'
      ? ['approve', 'reject', 'request-correction', 'suspend', 'reactivate']
      : ['approve', 'reject', 'request-correction'];
  }
}
