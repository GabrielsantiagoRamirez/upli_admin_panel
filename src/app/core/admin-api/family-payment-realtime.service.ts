import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval, Subscription } from 'rxjs';
import { switchMap } from 'rxjs/operators';
import { AdminFamilyPaymentsService } from './admin-family-payments.service';
import { FAMILY_PAYMENT_REALTIME_EVENTS } from './admin-family-payments.models';

@Injectable({ providedIn: 'root' })
export class FamilyPaymentRealtimeService {
  #api = inject(AdminFamilyPaymentsService);
  #destroyRef = inject(DestroyRef);

  readonly lastEventAt = signal<string | null>(null);
  readonly refreshTick = signal(0);

  #pollSub: Subscription | null = null;
  #since = new Date().toISOString();

  startPolling(intervalMs = 20_000): void {
    this.stopPolling();
    this.#pollSub = interval(intervalMs)
      .pipe(
        switchMap(() => this.#api.pollNotificationEvents(this.#since)),
        takeUntilDestroyed(this.#destroyRef)
      )
      .subscribe({
        next: response => {
          if (response.status === false) return;
          const items = Array.isArray(response.value) ? response.value : [];
          const relevant = items.filter(item =>
            FAMILY_PAYMENT_REALTIME_EVENTS.includes(
              String(item.eventType ?? item.type ?? '') as (typeof FAMILY_PAYMENT_REALTIME_EVENTS)[number]
            )
          );
          if (!relevant.length) return;
          const latest = relevant[0]?.createdAt;
          if (latest) this.#since = latest;
          this.lastEventAt.set(latest ?? new Date().toISOString());
          this.refreshTick.update(v => v + 1);
        },
      });
  }

  stopPolling(): void {
    this.#pollSub?.unsubscribe();
    this.#pollSub = null;
  }

  resetCursor(): void {
    this.#since = new Date().toISOString();
    this.lastEventAt.set(null);
  }
}
