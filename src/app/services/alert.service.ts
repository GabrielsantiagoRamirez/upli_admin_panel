import { Injectable, signal } from '@angular/core';
import { Response } from '../interfaces/response';

@Injectable({
  providedIn: 'root'
})
export class AlertService {

  isLoading = signal(false);
  loadingMessage = signal('Cargando informacion');
  loadingEstimate = signal('Tiempo estimado: 5 a 10 segundos');
  private pendingRequests = 0;
  private manualLoading = false;
  notify = signal({
    title: 'title',
    msg: '',
    status: false,
    actionLabel: '' as string | undefined,
    action: undefined as (() => void) | undefined,
  });

  loadingStatus = (
    value: boolean = false,
    options?: { message?: string; estimate?: string }
  ) => {
    this.manualLoading = value;
    if (options?.message) this.loadingMessage.set(options.message);
    if (options?.estimate) this.loadingEstimate.set(options.estimate);
    this.syncLoadingState();
  };

  startRequestLoading(message = 'Cargando informacion', estimate = 'Tiempo estimado: 5 a 10 segundos') {
    this.pendingRequests += 1;
    this.loadingMessage.set(message);
    this.loadingEstimate.set(estimate);
    this.syncLoadingState();
  }

  finishRequestLoading() {
    this.pendingRequests = Math.max(0, this.pendingRequests - 1);
    this.syncLoadingState();
  }

  error(message?: string, action?: { label: string; handler: () => void }) {
    this.notify.set({
      title: 'Error',
      msg: message ?? 'Ha ocurrido un error',
      status: true,
      actionLabel: action?.label,
      action: action?.handler,
    });
  }

  success(message?: string) {
    this.notify.set({
      title: 'Success',
      msg: message ?? 'Proceso exitoso',
      status: true,
      actionLabel: undefined,
      action: undefined,
    });
  }

  info(message: string) {
    this.notify.set({
      title: 'Info',
      msg: message,
      status: true,
      actionLabel: undefined,
      action: undefined,
    });
  }

  warning(message: string) {
    this.notify.set({
      title: 'Warning',
      msg: message ?? 'Precausión',
      status: true,
      actionLabel: undefined,
      action: undefined,
    });
  }

  clear() {
    this.notify.set({
      title: '',
      msg: '',
      status: false,
      actionLabel: undefined,
      action: undefined,
    });
  }

  displayError(error?: string) {
    this.loadingStatus();
    this.error(error ?? "Ha ocurrido un error");
  }

  displayErrorWithAction(message: string, actionLabel: string, handler: () => void) {
    this.loadingStatus();
    this.error(message, { label: actionLabel, handler });
  }

  runNotifyAction() {
    const action = this.notify().action;
    this.clear();
    action?.();
  }

  displaySuccess(message?: string) {
    this.loadingStatus();
    this.success(message ?? "Proceso exitoso");
  }

  finishRequest(data: Response, printSuccess: boolean = false) {
    if (!data.status) {
      this.displayError(data.msg);
      return null;
    }

    this.loadingStatus();

    if (printSuccess)
      this.displaySuccess();

    return data.value;
  }

  displayResult = (data: Response) => data.status ? this.displaySuccess() : this.displayError(data.msg);

  private syncLoadingState() {
    this.isLoading.set(this.manualLoading || this.pendingRequests > 0);
  }
}
