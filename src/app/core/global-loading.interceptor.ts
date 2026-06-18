import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize } from 'rxjs/operators';
import { AlertService } from '../services/alert.service';

export const globalLoadingInterceptor: HttpInterceptorFn = (req, next) => {
  const alertService = inject(AlertService);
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
