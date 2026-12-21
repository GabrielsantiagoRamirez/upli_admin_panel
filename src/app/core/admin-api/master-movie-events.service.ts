import { Injectable, inject, signal } from '@angular/core';
import { Subscription, timer } from 'rxjs';
import { MasterMovieEvent } from './master-movie.models';
import { MasterMovieService } from './master-movie.service';
import { apiValue } from './master-kids.util';
import { buildApiUrl } from './api-url.util';
import { UserService } from '../../services/user.service';

@Injectable({ providedIn: 'root' })
export class MasterMovieEventsService {
  private readonly api = inject(MasterMovieService);
  private readonly users = inject(UserService);
  private request?: Subscription;
  private scheduled?: Subscription;
  private generation = 0;
  private failures = 0;
  private seen = new Set<number>();
  private stream?: AbortController;

  readonly events = signal<MasterMovieEvent[]>([]);
  readonly cursor = signal(0);
  readonly connected = signal(false);
  readonly error = signal('');

  start(): void {
    this.stop();
    this.events.set([]);
    this.cursor.set(this.savedCursor());
    this.error.set('');
    this.failures = 0;
    this.seen = new Set<number>();
    this.poll(++this.generation);
  }

  stop(): void {
    this.generation++;
    this.request?.unsubscribe();
    this.scheduled?.unsubscribe();
    this.stream?.abort();
    this.stream = undefined;
    this.request = undefined;
    this.scheduled = undefined;
    this.connected.set(false);
  }

  private poll(generation: number): void {
    if (generation !== this.generation) return;
    this.request = this.api.events(this.cursor(), 100).subscribe({
      next: response => {
        if (generation !== this.generation) return;
        try {
          const value = apiValue(response);
          const page = Array.isArray(value)
            ? { items: value, nextCursor: value.reduce((max, item) => Math.max(max, item.cursor), this.cursor()), hasMore: false }
            : value;
          const incoming = page.items
            .filter(item => Number.isFinite(item.cursor))
            .sort((a, b) => a.cursor - b.cursor)
            .filter(item => {
              if (this.seen.has(item.cursor)) return false;
              this.seen.add(item.cursor);
              return true;
            });
          if (incoming.length) this.events.update(items => [...items, ...incoming].slice(-200));
          const largest = incoming.reduce((max, item) => Math.max(max, item.cursor), this.cursor());
          this.cursor.set(Math.max(largest, Number(page.nextCursor) || 0));
          this.saveCursor();
          this.connected.set(true);
          this.error.set('');
          this.failures = 0;
          if (page.hasMore) this.schedule(generation, 0);
          else if (!this.connectStream(generation)) this.schedule(generation, 2_000);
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
    this.error.set(error instanceof Error ? error.message : 'No se pudieron consultar eventos Movie.');
    this.failures++;
    this.schedule(generation, Math.min(30_000, 1_000 * 2 ** (this.failures - 1)));
  }

  private schedule(generation: number, delay: number): void {
    this.scheduled?.unsubscribe();
    this.scheduled = timer(delay).subscribe(() => this.poll(generation));
  }

  private connectStream(generation: number): boolean {
    const token = this.clientToken();
    if (!token || typeof fetch !== 'function' || typeof TextDecoder === 'undefined') return false;
    this.stream?.abort();
    const controller = new AbortController();
    this.stream = controller;
    void this.readStream(generation, token, controller);
    return true;
  }

  private async readStream(generation: number, token: string, controller: AbortController): Promise<void> {
    try {
      const response = await fetch(`${buildApiUrl('v1/movie/events/stream')}?cursor=${this.cursor()}`, {
        headers: { Accept: 'text/event-stream', Authorization: `Bearer ${token}` },
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok || !response.body) throw new Error(`SSE Movie respondió ${response.status}.`);
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (generation === this.generation && !controller.signal.aborted) {
        const chunk = await reader.read();
        if (chunk.done) throw new Error('El stream Movie terminó.');
        buffer += decoder.decode(chunk.value, { stream: true }).replace(/\r\n/g, '\n');
        let boundary = buffer.indexOf('\n\n');
        while (boundary >= 0) {
          const frame = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          this.consumeFrame(frame);
          boundary = buffer.indexOf('\n\n');
        }
      }
    } catch (error) {
      if (generation !== this.generation || controller.signal.aborted) return;
      this.stream = undefined;
      this.retry(generation, error);
    }
  }

  private consumeFrame(frame: string): void {
    const data = frame.split('\n').filter(line => line.startsWith('data:'))
      .map(line => line.slice(5).trimStart()).join('\n');
    if (!data) return;
    try {
      const event = JSON.parse(data) as MasterMovieEvent;
      if (!Number.isFinite(event.cursor) || this.seen.has(event.cursor)) return;
      this.seen.add(event.cursor);
      this.cursor.set(Math.max(this.cursor(), event.cursor));
      this.saveCursor();
      this.events.update(items => [...items, event].slice(-200));
      this.connected.set(true);
      this.error.set('');
      this.failures = 0;
    } catch {
      this.error.set('Se recibió un evento Movie inválido; se conservará el cursor anterior.');
    }
  }

  private clientToken(): string {
    let token = this.users.customer().authToken;
    if (!token && this.users.validateCustomerToken()) token = this.users.customer().authToken;
    return String(token ?? '').replace(/[\r\n]+/g, '').trim();
  }

  private savedCursor(): number {
    const value = Number(sessionStorage.getItem('ciervo_movie_event_cursor') ?? 0);
    return Number.isFinite(value) && value >= 0 ? value : 0;
  }

  private saveCursor(): void {
    sessionStorage.setItem('ciervo_movie_event_cursor', String(this.cursor()));
  }
}
