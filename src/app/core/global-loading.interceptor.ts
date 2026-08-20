import { HttpContextToken, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs/operators';
import { AlertService } from '../services/alert.service';

/** Marca requests que no deben bloquear la UI con el overlay global. */
export const SKIP_GLOBAL_LOADING = new HttpContextToken<boolean>(() => false);

function shouldSkipGlobalLoading(url: string, skipFlag: boolean): boolean {
  if (skipFlag) return true;
  // Generacion/consulta QR: el overlay fullscreen dejaba la pagina "congelada".
  return /\/api\/(?:qr(?:\/|$)|businesses\/\d+\/payment-qrs)/i.test(url);
}

export const globalLoadingInterceptor: HttpInterceptorFn = (req, next) => {
  const alertService = inject(AlertService);
  if (shouldSkipGlobalLoading(req.url, req.context.get(SKIP_GLOBAL_LOADING))) {
    return next(req);
  }

  let shown = false;
  const timer = window.setTimeout(() => {
    shown = true;
    alertService.startRequestLoading('Cargando informacion', 'Tiempo estimado: 5 a 10 segundos');
  }, 250);

  return next(req).pipe(
    finalize(() => {
      window.clearTimeout(timer);
      if (shown) alertService.finishRequestLoading();
    })
  );
};
