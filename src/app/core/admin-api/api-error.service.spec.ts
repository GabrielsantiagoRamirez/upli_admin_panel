import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { ApiErrorService } from './api-error.service';

describe('ApiErrorService', () => {
  const service = new ApiErrorService();

  it('incluye correlación en errores de servidor sin exponer el detalle', () => {
    const error = new HttpErrorResponse({
      status: 500,
      error: { detail: 'stack interno', correlationId: 'corr-123' },
    });
    const message = service.getErrorMessage(error);
    expect(message).toContain('ID de correlación: corr-123');
    expect(message).not.toContain('stack interno');
  });

  it('respeta Retry-After en 429', () => {
    const error = new HttpErrorResponse({
      status: 429,
      headers: new HttpHeaders({ 'Retry-After': '12' }),
    });
    expect(service.getErrorMessage(error)).toContain('12 segundos');
  });
});
