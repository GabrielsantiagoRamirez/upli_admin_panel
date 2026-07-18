import { Injectable, inject, signal } from '@angular/core';
import { Subscription, timer } from 'rxjs';
import { MasterMovieEvent } from './master-movie.models';
import { MasterMovieService } from './master-movie.service';
import { apiValue } from './master-kids.util';

@Injectable({ providedIn: 'root' })
export class MasterMovieEventsService {
  private readonly api = inject(MasterMovieService);
  private request?: Subscription;
  private scheduled?: Subscription;
  private generation = 0;
  private failures = 0;
  private seen = new Set<number>();

  readonly events = signal<MasterMovieEvent[]>([]);
  readonly cursor = signal(0);
  readonly connected = signal(false);
  readonly error = signal('');

  start(): void {
    this.stop();
    this.events.set([]);
    this.cursor.set(0);
    this.error.set('');
    this.failures = 0;
    this.seen = new Set<number>();
    this.poll(++this.generation);
  }

  stop(): void {
    this.generation++;
    this.request?.unsubscribe();
    this.scheduled?.unsubscribe();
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
          const page = apiValue(response);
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
          this.connected.set(true);
          this.error.set('');
          this.failures = 0;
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
    this.error.set(error instanceof Error ? error.message : 'No se pudieron consultar eventos Movie.');
    this.failures++;
    this.schedule(generation, Math.min(30_000, 1_000 * 2 ** (this.failures - 1)));
  }

  private schedule(generation: number, delay: number): void {
    this.scheduled?.unsubscribe();
    this.scheduled = timer(delay).subscribe(() => this.poll(generation));
  }
}
