import { HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { ApiResponse, PagedResponse } from './api-response.models';
import { ScheduleWindow, ShieldDecision } from './master-kids.models';

// Único ID de timezone que el contrato documenta explícitamente como soportado.
export const SUPPORTED_KIDS_TIMEZONES = ['America/Bogota'] as const;

export function apiValue<T>(response: ApiResponse<T> | T): T {
  const wrapped = response as ApiResponse<T>;
  if (wrapped?.status === false || wrapped?.success === false) {
    throw new Error(wrapped.msg ?? wrapped.message ?? 'La operación fue rechazada.');
  }
  return (wrapped?.value ?? wrapped?.data ?? response) as T;
}

export function createIntentKey(prefix: string): string {
  const random = globalThis.crypto?.randomUUID?.() ??
    `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${random}`.slice(0, 100);
}

export function validateScheduleJson(value: string): string | null {
  try {
    const parsed = JSON.parse(value) as { windows?: unknown };
    if (!Array.isArray(parsed.windows)) return 'scheduleJson debe contener un arreglo windows.';
    for (const item of parsed.windows) {
      const window = item as Partial<ScheduleWindow>;
      if (!Number.isInteger(window.day) || window.day! < 0 || window.day! > 6 ||
          !Number.isInteger(window.startMinutes) || window.startMinutes! < 0 || window.startMinutes! > 1439 ||
          !Number.isInteger(window.endMinutes) || window.endMinutes! < 0 || window.endMinutes! > 1439 ||
          window.startMinutes! > window.endMinutes!) {
        return 'Cada ventana debe tener day 0..6 y minutos 0..1439 en orden.';
      }
    }
    return null;
  } catch {
    return 'scheduleJson debe ser un string JSON válido.';
  }
}

export function validateKidsTimezone(value: string): string | null {
  return (SUPPORTED_KIDS_TIMEZONES as readonly string[]).includes(value)
    ? null
    : 'Selecciona un ID de timezone soportado.';
}

export function validateCoordinates(latitude?: number | null, longitude?: number | null): string | null {
  if (latitude == null || longitude == null) return 'Latitud y longitud son obligatorias juntas (fail-closed).';
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    return 'Coordenadas fuera de rango.';
  }
  return null;
}

export function csvFilename(response: HttpResponse<Blob>, fallback = 'kids-audit.csv'): string {
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const utf = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  const plain = disposition.match(/filename="?([^";]+)"?/i);
  const raw = utf?.[1] ? decodeURIComponent(utf[1]) : plain?.[1];
  return (raw ?? fallback).replace(/[\\/:*?"<>|]/g, '_');
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function asPaged<T>(value: PagedResponse<T> | T[]): PagedResponse<T> {
  return Array.isArray(value)
    ? { page: 1, pageSize: value.length, total: value.length, totalPages: 1, items: value }
    : value;
}

export function shieldDecision(source: Record<string, unknown>): ShieldDecision {
  const nested = source['shield'] ?? source['shieldDecision'] ?? source['rulesDecision'];
  const value = nested && typeof nested === 'object'
    ? nested as Record<string, unknown>
    : source;
  const hasAllowed = typeof value['allowed'] === 'boolean' || typeof value['Allowed'] === 'boolean';
  const hasApproval = typeof value['requiresApproval'] === 'boolean' || typeof value['RequiresApproval'] === 'boolean';
  const allowed = value['allowed'] ?? value['Allowed'];
  const requiresApproval = value['requiresApproval'] ?? value['RequiresApproval'];
  const reason = value['reasonCode'] ?? value['ReasonCode'] ?? value['code'];
  return {
    available: hasAllowed || hasApproval || reason != null,
    allowed: hasAllowed ? Boolean(allowed) : undefined,
    requiresApproval: hasApproval ? Boolean(requiresApproval) : undefined,
    critical: hasAllowed && allowed === false && (!hasApproval || requiresApproval === false),
    reasonCode: reason == null ? undefined : String(reason),
  };
}

export function contextualKidsError(error: unknown, action: string, fallback: string): string {
  if (!(error instanceof HttpErrorResponse)) return fallback;
  if (error.status === 403) return `No tienes autoridad Master para ${action}.`;
  if (error.status === 404) return `No se encontró el recurso para ${action}. Regresa al listado y actualiza.`;
  if (error.status === 409) return `El estado cambió mientras intentabas ${action}. Actualiza el recurso antes de reintentar.`;
  if (error.status === 422) return `No se pudo ${action} por una regla de validación. Revisa los datos y el estado actual.`;
  return fallback;
}

export function isKidsConflict(error: unknown): boolean {
  return error instanceof HttpErrorResponse && error.status === 409;
}
