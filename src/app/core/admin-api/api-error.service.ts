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
      if (typeof payload === 'string' && payload) return payload;
      if (payload && typeof payload === 'object') {
        const planLimitMessage = this.getPlanLimitMessage(payload);
        if (planLimitMessage) return planLimitMessage;
        return payload.msg || payload.message || payload.title || this.getFallbackMessage(error.status);
      }
      return this.getFallbackMessage(error.status);
    }
    return 'Error inesperado.';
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
    if (status >= 500) return 'El servidor no pudo procesar la solicitud. Intenta mas tarde.';
    return 'No fue posible completar la solicitud.';
  }
}
