import { Injectable, signal } from '@angular/core';
import { Response } from '../interfaces/response';

@Injectable({
  providedIn: 'root'
})
export class AlertService {

  isLoading = signal(false);
  notify = signal({
    title: 'title',
    msg: '',
    status: false
  });

  loadingStatus = (value: boolean = false) => this.isLoading.set(value);

  error(message?: string) {
    this.notify.set({
      title: 'Error',
      msg: message ?? 'Ha ocurrido un error',
      status: true
    });
  }

  success(message?: string) {
    this.notify.set({
      title: 'Success',
      msg: message ?? 'Proceso exitoso',
      status: true
    });
  }

  info(message: string) {
    this.notify.set({
      title: 'Info',
      msg: message,
      status: true
    });
  }

  warning(message: string) {
    this.notify.set({
      title: 'Warning',
      msg: message ?? 'Precausión',
      status: true
    });
  }

  displayError(error?: string) {
    this.loadingStatus();
    this.error(error ?? "Ha ocurrido un error");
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
}