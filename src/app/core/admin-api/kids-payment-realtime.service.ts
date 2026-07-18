import { Injectable, inject, signal } from '@angular/core';
import { Subscription, timer } from 'rxjs';
import { KidsPaymentSessionEvent } from './master-kids.models';
import { MasterKidsService } from './master-kids.service';
import { apiValue } from './master-kids.util';

const TERMINAL = new Set(['rejected', 'paymentsuccess', 'paymentfailed', 'expired', 'cancelled']);
const TERMINAL_NUMERIC: Record<string, string> = {
  '7': 'Rejected', '9': 'PaymentSuccess', '10': 'PaymentFailed', '11': 'Expired', '12': 'Cancelled',
};

function normalized(value: unknown): string {
  return String(value ?? '').replace(/[^a-z]/gi, '').toLowerCase();
}

export function terminalKidsEvent(event: KidsPaymentSessionEvent): string | null {
  const eventType = normalized(event.type);
  if (TERMINAL.has(eventType)) return event.type;
  if (!event.payloadJson || event.payloadJson.length > 10_000) return null;
  try {
    const payload = JSON.parse(event.payloadJson) as Record<string, unknown>;
    const status = payload['status'] ?? payload['sessionStatus'] ?? payload['statusName'] ?? payload['state'];
    return TERMINAL_NUMERIC[String(status)] ?? (TERMINAL.has(normalized(status)) ? String(status) : null);
  } catch {
    return null;
  }
}

@Injectable({ providedIn: 'root' })
export class KidsPaymentRealtimeService {
  private readonly api = inject(MasterKidsService);
  private request?: Subscription;
  private scheduled?: Subscription;
  private generation = 0;
  private seen = new Set<number>();
  private failures = 0;

  readonly events = signal<KidsPaymentSessionEvent[]>([]);
  readonly connected = signal(false);
  readonly polling = signal(false);
  readonly cursor = signal(0);
  readonly terminalStatus = signal<string | null>(null);
  readonly error = signal('');
  readonly sessionId = signal('');

  start(publicSessionId: string): void {
    const clean = publicSessionId.trim();
    if (!clean) return;
    this.stop();
    this.sessionId.set(clean);
    this.events.set([]);
    this.cursor.set(0);
    this.terminalStatus.set(null);
    this.error.set('');
    this.seen = new Set<number>();
    this.failures = 0;
    this.poll(++this.generation);
  }

  stop(): void {
    this.generation++;
    this.request?.unsubscribe();
    this.scheduled?.unsubscribe();
    this.request = undefined;
    this.scheduled = undefined;
    this.polling.set(false);
    this.connected.set(false);
  }

  private poll(generation: number): void {
    if (generation !== this.generation || this.terminalStatus()) return;
    this.polling.set(true);
    this.request = this.api.paymentSessionEvents(this.sessionId(), this.cursor(), 100).subscribe({
      next: response => {
        if (generation !== this.generation) return;
        try {
          const page = apiValue(response);
          const incoming = page.items
            .filter(item => Number.isFinite(item.cursor))
            .sort((a, b) => a.cursor - b.cursor)
            .filter(item => {
              if (this.seen.has(item.cursor)) return false;
              this.seen.add(item.cursor);
              return true;
            });
          if (incoming.length) this.events.update(current => [...current, ...incoming]);
          const largest = incoming.reduce((max, item) => Math.max(max, item.cursor), this.cursor());
          this.cursor.set(Math.max(largest, Number(page.nextCursor) || 0));
          this.connected.set(true);
          this.error.set('');
          this.failures = 0;
          const terminal = incoming.map(terminalKidsEvent).find(Boolean) ?? null;
          if (terminal) {
            this.terminalStatus.set(terminal);
            this.stop();
            return;
          }
          this.schedule(generation, page.hasMore ? 0 : 2_000);
        } catch (error) {
          this.retry(generation, error);
        }
      },
      error: error => this.retry(generation, error),
    });
  }

  private retry(generation: number, error: unknown): void {
    if (generation !== this.generation) return;
    this.connected.set(false);
    this.error.set(error instanceof Error ? error.message : 'No se pudieron consultar los eventos.');
    this.failures++;
    this.schedule(generation, Math.min(30_000, 1_000 * 2 ** (this.failures - 1)));
  }

  private schedule(generation: number, delay: number): void {
    this.polling.set(false);
    this.scheduled?.unsubscribe();
    this.scheduled = timer(delay).subscribe(() => this.poll(generation));
  }
}
