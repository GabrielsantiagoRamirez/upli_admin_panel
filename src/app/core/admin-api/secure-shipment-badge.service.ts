import { Injectable, inject, signal, OnDestroy } from '@angular/core';
import { AdminSecureShipmentService } from './admin-secure-shipment.service';

@Injectable({ providedIn: 'root' })
export class SecureShipmentBadgeService implements OnDestroy {
  #api = inject(AdminSecureShipmentService);

  openDisputes = signal(0);
  #timer: ReturnType<typeof setInterval> | null = null;

  refresh(): void {
    this.#api.disputes(100).subscribe({
      next: response => {
        if (response.status === false) return;
        const items = response.value ?? response.data ?? [];
        this.openDisputes.set(Array.isArray(items) ? items.length : 0);
      },
      error: () => {},
    });
  }

  startPolling(intervalMs = 60_000): void {
    this.refresh();
    this.stopPolling();
    this.#timer = setInterval(() => this.refresh(), intervalMs);
  }

  stopPolling(): void {
    if (this.#timer) {
      clearInterval(this.#timer);
      this.#timer = null;
    }
  }

  ngOnDestroy(): void {
    this.stopPolling();
  }
}
