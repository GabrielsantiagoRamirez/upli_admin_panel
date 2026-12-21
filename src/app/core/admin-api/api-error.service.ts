import { Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ApiErrorResponse } from './api-response.models';

@Injectable({
  providedIn: 'root',
})
export class ApiErrorService {
  getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const payload = error.error as ApiErrorResponse | string | null;
      if (error.status === 429) {
        return this.withCorrelationId(this.getRateLimitMessage(error), this.getCorrelationId(error));
      }
      if (typeof payload === 'string' && payload) {
        return this.withCorrelationId(this.localizeKnownMessage(payload), this.getCorrelationId(error));
      }
      if (payload && typeof payload === 'object') {
        const planLimitMessage = this.getPlanLimitMessage(payload);
        if (planLimitMessage) {
          return this.withCorrelationId(planLimitMessage, this.getCorrelationId(error, payload));
        }

        const rawMessage = error.status >= 500
          ? this.getFallbackMessage(error.status)
          : this.getValidationMessage(payload)
            || payload.detail
            || payload.title
            || payload.msg
            || payload.message
            || payload.errorCode
            || this.getFallbackMessage(error.status);
        const message = this.localizeKnownMessage(rawMessage, payload);
        return this.withCorrelationId(message, this.getCorrelationId(error, payload));
      }
      return this.withCorrelationId(this.getFallbackMessage(error.status), this.getCorrelationId(error));
    }
    return 'Error inesperado.';
  }

  private localizeKnownMessage(message: string, payload?: ApiErrorResponse): string {
    const text = String(message ?? '').trim();
    if (!text) return text;
    const lower = text.toLowerCase();
    const errors = payload?.errors && typeof payload.errors === 'object' ? payload.errors : {};
    const ownerTypeError = Object.entries(errors).some(([key, values]) =>
      /ownertype/i.test(key) || (Array.isArray(values) && values.some(v => /ownertype/i.test(String(v))))
    );
    if (ownerTypeError || /ownertype.*required/i.test(lower)) {
      return 'Solo el dueño del comercio puede generar este QR. Inicia sesión como owner o selecciona un negocio activo.';
    }
    if (/invalid column name 'tax_id'/i.test(text)) {
      return 'No se pudieron cargar estadísticas de favoritos. Contacta soporte técnico.';
    }
    const errorCode = String(payload?.errorCode ?? '').toUpperCase();
    if (errorCode === 'QR_OWNER_ONLY') {
      return payload?.msg ?? 'Solo el dueño del comercio puede generar este QR. Inicia sesión como owner o selecciona un negocio activo.';
    }
    if (errorCode === 'FAVORITES_QUERY_ERROR') {
      return payload?.msg ?? 'No se pudieron cargar estadísticas de favoritos.';
    }
    if (/the (\w+) field is required/i.test(text)) {
      const match = text.match(/the (\w+) field is required/i);
      const field = match?.[1] ?? 'campo';
      return `Falta el campo obligatorio «${field}». Revisa los datos e intenta de nuevo.`;
    }
    return text;
  }

  private getValidationMessage(payload: ApiErrorResponse): string {
    if (!payload.errors || typeof payload.errors !== 'object') return '';
    const messages = Object.values(payload.errors)
      .flatMap((values) => Array.isArray(values) ? values : [])
      .map((value) => this.localizeKnownMessage(String(value).trim()))
      .filter(Boolean);
    return [...new Set(messages)].join(' ');
  }

  private getCorrelationId(error: HttpErrorResponse, payload?: ApiErrorResponse): string {
    return String(
      payload?.correlationId
      ?? error.headers?.get('X-Correlation-ID')
      ?? ''
    ).trim();
  }

  private withCorrelationId(message: string, correlationId: string): string {
    return correlationId ? `${message} ID de correlación: ${correlationId}` : message;
  }

  private getPlanLimitMessage(payload: ApiErrorResponse): string {
    const value = payload.value;
    const record = value && typeof value === 'object' ? value as Record<string, unknown> : {};
    const code = String(record['code'] ?? payload.msg ?? payload.message ?? '').toUpperCase();
    if (code !== 'PLAN_LIMIT_REACHED') return '';

    const feature = this.featureLabel(String(record['feature'] ?? ''));
    const requiredPlan = String(record['requiredPlan'] ?? '').trim();
    const current = record['current'];
    const limit = record['limit'];
    const usageText = current !== undefined && limit !== undefined ? ` (${current} de ${limit})` : '';
    const upgradeText = requiredPlan ? ` Mejora a ${this.planLabel(requiredPlan)} para continuar.` : ' Mejora tu plan para continuar.';
    return `Alcanzaste el limite de ${feature} de tu plan actual${usageText}.${upgradeText}`;
  }

  private featureLabel(feature: string): string {
    const labels: Record<string, string> = {
      'businesses.max': 'negocios',
      'services.active': 'servicios activos',
      'products.active': 'productos activos',
      'events.active': 'eventos activos',
      'promotions.active': 'promociones activas',
      'discounts.active': 'descuentos activos',
      'branches.max': 'sucursales',
      'staff.max': 'personal',
      'giftcards.active': 'gift cards activas',
      'rewards.active': 'recompensas activas',
      'coupons.active': 'cupones activos',
      'ads.active': 'campanas activas',
    };
    return labels[feature] ?? (feature.replace(/[._-]+/g, ' ') || 'recursos');
  }

  private planLabel(plan: string): string {
    const normalized = plan.toLowerCase();
    return normalized ? normalized.charAt(0).toUpperCase() + normalized.slice(1) : plan;
  }

  private getFallbackMessage(status: number): string {
    if (status === 0) return 'No fue posible conectar con el servidor.';
    if (status === 400) return 'La solicitud no es valida. Revisa la informacion e intenta de nuevo.';
    if (status === 401) return 'Tu sesion expiro. Inicia sesion nuevamente.';
    if (status === 403) return 'No tienes permisos para consultar esta informacion.';
    if (status === 404) return 'No hay datos disponibles actualmente.';
    if (status === 409) return 'La operación entra en conflicto con el estado actual. Actualiza e intenta de nuevo.';
    if (status === 410) return 'El recurso ya no está disponible.';
    if (status === 422) return 'No fue posible procesar la operación solicitada.';
    if (status === 429) return 'Se alcanzó el límite de solicitudes. Espera antes de intentar nuevamente.';
    if (status >= 500) return 'El servidor no pudo procesar la solicitud. Intenta mas tarde.';
    return 'No fue posible completar la solicitud.';
  }

  private getRateLimitMessage(error: HttpErrorResponse): string {
    const retryAfter = error.headers?.get('Retry-After')?.trim();
    if (!retryAfter) return this.getFallbackMessage(429);
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds > 0) {
      return `Se alcanzó el límite de solicitudes. Intenta nuevamente en ${Math.ceil(seconds)} segundos.`;
    }
    const retryAt = new Date(retryAfter);
    if (!Number.isNaN(retryAt.getTime())) {
      const waitSeconds = Math.max(1, Math.ceil((retryAt.getTime() - Date.now()) / 1000));
      return `Se alcanzó el límite de solicitudes. Intenta nuevamente en ${waitSeconds} segundos.`;
    }
    return this.getFallbackMessage(429);
  }
}
