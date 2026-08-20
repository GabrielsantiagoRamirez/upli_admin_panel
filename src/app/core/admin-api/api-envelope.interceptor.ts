import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { map } from 'rxjs';
import { ApiResponse, isApiFailure } from './api-response.models';

function semanticStatus(body: ApiResponse<unknown>): number {
  const code = String(body.errorCode ?? '').toUpperCase();
  if (/^(UNAUTHENTICATED|UNAUTHORIZED|INVALID_CREDENTIALS|JWT_EXPIRED|JWT_INVALID|ACCESS_TOKEN_EXPIRED|REFRESH_TOKEN_INVALID)$/.test(code)) return 401;
  if (/(FORBIDDEN|OWNERSHIP|POLICY)/.test(code)) return 403;
  if (/(NOT_FOUND|NOTFOUND)/.test(code)) return 404;
  if (/(CONFLICT|ALREADY_|IDEMPOTENCY|OCCUPIED)/.test(code)) return 409;
  if (/(GONE|EXPIRED)/.test(code)) return 410;
  if (/(PAYMENT_ERROR|UNPROCESSABLE)/.test(code)) return 422;
  if (/(RATE_LIMIT|TOO_MANY)/.test(code)) return 429;
  return 400;
}

/**
 * Normaliza los envelopes legacy que comunican un fallo con HTTP 200.
 * Así, todas las pantallas recorren el mismo canal de error que ProblemDetails.
 */
export const apiEnvelopeInterceptor: HttpInterceptorFn = (request, next) =>
  next(request).pipe(
    map(event => {
      if (!(event instanceof HttpResponse)) return event;
      const body = event.body as ApiResponse<unknown> | null;
      if (!body || typeof body !== 'object' || !isApiFailure(body)) return event;

      throw new HttpErrorResponse({
        error: body,
        headers: event.headers,
        status: semanticStatus(body),
        statusText: body.msg ?? body.message ?? 'API domain error',
        url: event.url ?? request.url,
      });
    })
  );
