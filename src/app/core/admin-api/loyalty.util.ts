import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { ApiErrorResponse, ApiResponse } from './api-response.models';
import { extractPagedItems, extractTotalPages } from './paged-response.util';
import { LoyaltyCountryCode } from './loyalty.models';

export function loyaltyCountryHeaders(country: LoyaltyCountryCode): { headers?: HttpHeaders } {
  if (!country) return {};
  return { headers: new HttpHeaders({ 'X-App-Country': country }) };
}

export function loyaltyCountryParams(
  filters: Record<string, string | number | undefined>,
  country: LoyaltyCountryCode
): Record<string, string | number | undefined> {
  if (!country) return filters;
  return { ...filters, country };
}

export function extractLoyaltyItems<T>(response: ApiResponse<unknown> | null | undefined): T[] {
  return extractPagedItems<T>(response);
}

export function extractLoyaltyTotalPages(response: ApiResponse<unknown> | null | undefined): number {
  return extractTotalPages(response);
}

export function readApiFieldError(error: unknown): { field?: string; msg: string; errorCode?: string } {
  if (!(error instanceof HttpErrorResponse)) {
    return { msg: 'Error inesperado.' };
  }
  const payload = error.error as ApiErrorResponse | null;
  const msg =
    payload?.msg ??
    payload?.message ??
    payload?.detail ??
    payload?.title ??
    'No se pudo completar la operación.';
  return {
    field: payload?.field,
    msg: String(msg),
    errorCode: payload?.errorCode,
  };
}

export function loyaltyErrorHint(errorCode?: string): string {
  switch (String(errorCode ?? '').toUpperCase()) {
    case 'EDIT_WINDOW_CLOSED':
      return 'Ventana de edición cerrada (3 días). Solicita permiso especial o solo activa/desactiva.';
    case 'SPECIAL_PERMISSION_REQUIRED':
      return 'Indica el motivo (campo reason) o pide permiso al SuperAdmin.';
    case 'CASHBACK_PERCENT_OUT_OF_RANGE':
      return 'El porcentaje de cashback debe estar entre 1 y 100.';
    case 'INVALID_SCHEDULE':
      return 'Revisa fechas, días y horarios de la campaña.';
    case 'PAYMENT_METHOD_NOT_ENABLED':
      return 'Algún método de pago seleccionado no está habilitado.';
    case 'ATTENDANCE_NOT_VERIFIABLE':
      return 'No se puede verificar asistencia; no publiques con minPartySize.';
    case 'FORBIDDEN_SCOPE':
      return 'No tienes alcance sobre esa sucursal o recurso.';
    case 'BRANCH_NOT_COVERED':
      return 'La sucursal no está cubierta por el programa.';
    case 'CONFIRMATION_REQUIRED':
      return 'El cliente debe generar y escanear el código de confirmación.';
    case 'IDEMPOTENCY_CONFLICT':
      return 'Esta venta ya fue procesada; reutiliza la misma Idempotency-Key.';
    default:
      return '';
  }
}

export function jsonDiffKeys(before: unknown, after: unknown): string[] {
  const b = before && typeof before === 'object' ? (before as Record<string, unknown>) : {};
  const a = after && typeof after === 'object' ? (after as Record<string, unknown>) : {};
  const keys = new Set([...Object.keys(b), ...Object.keys(a)]);
  return [...keys].filter(k => JSON.stringify(b[k]) !== JSON.stringify(a[k]));
}
