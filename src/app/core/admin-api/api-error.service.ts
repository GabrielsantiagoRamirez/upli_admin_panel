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
        return payload.message || payload.title || error.message;
      }
      return error.message || 'Error de comunicacion con la API.';
    }
    return 'Error inesperado.';
  }
}
