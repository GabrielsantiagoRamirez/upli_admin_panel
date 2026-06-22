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
        return payload.msg || payload.message || payload.title || this.getFallbackMessage(error.status);
      }
      return this.getFallbackMessage(error.status);
    }
    return 'Error inesperado.';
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
