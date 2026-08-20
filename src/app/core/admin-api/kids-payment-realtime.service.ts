import { Injectable, inject, signal } from '@angular/core';
import { Subscription, timer } from 'rxjs';
import { UserService } from '../../services/user.service';
import { KidsPaymentSessionEvent } from './master-kids.models';
import { buildApiUrl } from './api-url.util';
import { MasterKidsService } from './master-kids.service';
import { apiValue } from './master-kids.util';

const TERMINAL = new Set(['rejected', 'paymentsuccess', 'paymentfailed', 'expired', 'cancelled']);
const TERMINAL_NUMERIC: Record<string, string> = {
  '7': 'Rejected', '9': 'PaymentSuccess', '10': 'PaymentFailed', '11': 'Expired', '12': 'Cancelled',
};

function normalized(value: unknown): string {
  return String(value ?? '').replace(/[^a-z]/gi, '').toLowerCase();
}

export interface KidsSseParseResult {
  events: KidsPaymentSessionEvent[];
  remainder: string;
}

export function parseKidsSseChunk(remainder: string, chunk: string): KidsSseParseResult {
  const normalizedChunk = `${remainder}${chunk}`.replace(/\r\n?/g, '\n');
  const frames = normalizedChunk.split('\n\n');
  const pending = frames.pop() ?? '';
  const events = frames.map(parseKidsSseFrame).filter((event): event is KidsPaymentSessionEvent => event != null);
  return { events, remainder: pending };
}

function parseKidsSseFrame(frame: string): KidsPaymentSessionEvent | null {
  let id = '';
  let eventType = '';
  const data: string[] = [];
  for (const line of frame.split('\n')) {
    if (!line || line.startsWith(':')) continue;
    const separator = line.indexOf(':');
    const field = separator < 0 ? line : line.slice(0, separator);
    const value = separator < 0 ? '' : line.slice(separator + 1).replace(/^ /, '');
    if (field === 'id') id = value;
    else if (field === 'event') eventType = value;
    else if (field === 'data') data.push(value);
  }
  if (!data.length && !id && !eventType) return null;
  const rawData = data.join('\n');
  try {
    const parsed = JSON.parse(rawData) as unknown;
    if (parsed && typeof parsed === 'object') {
      const item = parsed as Record<string, unknown>;
      const isEventDto = item['cursor'] != null && item['type'] != null;
      const cursor = Number(item['cursor']);
      const type = String(item['type'] ?? '');
      if (isEventDto && Number.isFinite(cursor) && type) {
        return {
          ...item,
          cursor,
          type,
          payloadJson: typeof item['payloadJson'] === 'string'
            ? item['payloadJson']
            : item['payloadJson'] == null ? null : JSON.stringify(item['payloadJson']),
          createdAt: String(item['createdAt'] ?? ''),
        };
      }
    }
  } catch {
    // El data puede ser payloadJson y usar id/event como metadatos SSE.
  }
  const cursor = Number(id);
  if (!Number.isFinite(cursor) || !eventType) return null;
  return { cursor, type: eventType, payloadJson: rawData || null, createdAt: '' };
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
  private readonly users = inject(UserService);
  private request?: Subscription;
  private scheduled?: Subscription;
  private abortController?: AbortController;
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

  start(paymentSessionId: string): void {
    const clean = paymentSessionId.trim();
    if (!clean) return;
    this.stop();
    this.sessionId.set(clean);
    this.events.set([]);
    this.cursor.set(this.savedCursor(clean));
    this.terminalStatus.set(null);
    this.error.set('');
    this.seen = new Set<number>();
    this.failures = 0;
    this.openSse(++this.generation);
  }

  stop(): void {
    this.generation++;
    this.request?.unsubscribe();
    this.scheduled?.unsubscribe();
    this.abortController?.abort();
    this.request = undefined;
    this.scheduled = undefined;
    this.abortController = undefined;
    this.polling.set(false);
    this.connected.set(false);
  }

  private async openSse(generation: number): Promise<void> {
    if (!this.isCurrent(generation)) return;
    const token = this.users.getCustomerAccessToken();
    if (!token) {
      this.fallbackToPolling(generation, new Error('No hay access token para abrir el stream.'));
      return;
    }
    this.abortController?.abort();
    const controller = new AbortController();
    this.abortController = controller;
    const url = buildApiUrl(
      `kids/payments/${encodeURIComponent(this.sessionId())}/events?cursor=${encodeURIComponent(String(this.cursor()))}`
    );
    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'text/event-stream',
          Authorization: `Bearer ${token}`,
        },
        signal: controller.signal,
      });
      if (!this.isCurrent(generation, controller)) return;
      if (response.status === 401) {
        this.fallbackToPolling(generation, new Error('El stream requiere renovar la sesión.'));
        return;
      }
      if (!response.ok || !response.body) {
        this.fallbackToPolling(generation, new Error(`SSE no disponible (${response.status}).`));
        return;
      }
      this.connected.set(true);
      this.polling.set(false);
      this.error.set('');
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let remainder = '';
      while (this.isCurrent(generation, controller)) {
        const result = await reader.read();
        if (result.done) break;
        const parsed = parseKidsSseChunk(remainder, decoder.decode(result.value, { stream: true }));
        remainder = parsed.remainder;
        if (this.acceptEvents(parsed.events)) return;
      }
      const final = parseKidsSseChunk(remainder, `${decoder.decode()}\n\n`);
      if (this.acceptEvents(final.events)) return;
      if (this.isCurrent(generation, controller)) {
        this.fallbackToPolling(generation, new Error('El stream SSE se cerró.'));
      }
    } catch (error) {
      if (controller.signal.aborted || !this.isCurrent(generation, controller)) return;
      this.fallbackToPolling(generation, error);
    }
  }

  private poll(generation: number): void {
    if (generation !== this.generation || this.terminalStatus()) return;
    this.polling.set(true);
    this.request = this.api.paymentSessionEvents(this.sessionId(), this.cursor(), 100).subscribe({
      next: response => {
        if (generation !== this.generation) return;
        try {
          const page = apiValue(response);
          if (this.acceptEvents(page.items)) return;
          this.cursor.set(Math.max(this.cursor(), Number(page.nextCursor) || 0));
          this.saveCursor();
          this.connected.set(true);
          this.error.set('');
          if (page.hasMore) this.schedulePoll(generation, 0);
          else this.scheduleSse(generation, this.backoff());
        } catch (error) {
          this.retryPolling(generation, error);
        }
      },
      error: error => this.retryPolling(generation, error),
    });
  }

  private acceptEvents(items: KidsPaymentSessionEvent[]): boolean {
    const candidates = items
      .filter(item => Number.isFinite(item.cursor))
      .sort((a, b) => a.cursor - b.cursor);
    const incoming: KidsPaymentSessionEvent[] = [];
    let terminal: string | null = null;
    for (const item of candidates) {
      if (this.seen.has(item.cursor)) continue;
      this.seen.add(item.cursor);
      incoming.push(item);
      terminal = terminalKidsEvent(item);
      if (terminal) break;
    }
    if (incoming.length) {
      this.events.update(current => [...current, ...incoming]);
      this.cursor.set(incoming.reduce((max, item) => Math.max(max, item.cursor), this.cursor()));
      this.saveCursor();
      this.failures = 0;
    }
    if (!terminal) return false;
    this.terminalStatus.set(terminal);
    this.abortController?.abort();
    this.request?.unsubscribe();
    this.scheduled?.unsubscribe();
    this.request = undefined;
    this.scheduled = undefined;
    this.polling.set(false);
    this.connected.set(false);
    return true;
  }

  private fallbackToPolling(generation: number, error: unknown): void {
    if (!this.isCurrent(generation)) return;
    this.abortController?.abort();
    this.abortController = undefined;
    this.connected.set(false);
    this.error.set(error instanceof Error ? error.message : 'No se pudieron consultar los eventos.');
    this.failures++;
    this.schedulePoll(generation, 0);
  }

  private retryPolling(generation: number, error: unknown): void {
    if (!this.isCurrent(generation)) return;
    this.error.set(error instanceof Error ? error.message : 'No se pudieron consultar los eventos.');
    this.failures++;
    this.schedulePoll(generation, this.backoff());
  }

  private schedulePoll(generation: number, delay: number): void {
    this.polling.set(false);
    this.scheduled?.unsubscribe();
    this.scheduled = timer(delay).subscribe(() => this.poll(generation));
  }

  private scheduleSse(generation: number, delay: number): void {
    this.polling.set(false);
    this.scheduled?.unsubscribe();
    this.scheduled = timer(delay).subscribe(() => void this.openSse(generation));
  }

  private backoff(): number {
    return Math.min(30_000, 1_000 * 2 ** Math.max(0, this.failures - 1));
  }

  private isCurrent(generation: number, controller?: AbortController): boolean {
    return generation === this.generation
      && !this.terminalStatus()
      && (!controller || this.abortController === controller);
  }

  private cursorKey(sessionId = this.sessionId()): string {
    return `ciervo_kids_event_cursor:${sessionId}`;
  }

  private savedCursor(sessionId: string): number {
    const value = Number(sessionStorage.getItem(this.cursorKey(sessionId)) ?? 0);
    return Number.isFinite(value) && value >= 0 ? value : 0;
  }

  private saveCursor(): void {
    if (this.sessionId()) sessionStorage.setItem(this.cursorKey(), String(this.cursor()));
  }
}
