import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { forkJoin, finalize } from 'rxjs';
import { CinemaHallAdminDto, MovieAdminDto, MovieShowtimeAdminDto, MovieShowtimeStatus, MovieStatus, SaveMovieShowtimeDto } from '../../../core/admin-api/admin-movie.models';
import { AdminMovieService } from '../../../core/admin-api/admin-movie.service';
import { extractApiItems, extractApiPaged } from '../../../core/admin-api/admin-list.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { isApiFailure } from '../../../core/admin-api/api-response.models';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { resolveMovieBusinessScope } from '../../../core/admin-api/movie-business-context.util';
import { normalizeMovieGuid, SHOWTIME_STATUS_OPTIONS, showtimeStatusLabel, toIsoDate, validateShowtimeDto } from '../../../core/admin-api/movie-status.util';

interface ShowtimeForm { movieId: string; hallId: string; startsAt: string; endsAt: string; currency: string; basePrice: number; status: MovieShowtimeStatus; }

@Component({ selector: 'app-admin-showtimes', standalone: true, imports: [CommonModule, FormsModule], templateUrl: './showtimes.component.html', styleUrl: './showtimes.component.scss' })
export class ShowtimesComponent implements OnInit {
  #api = inject(AdminMovieService); #errors = inject(ApiErrorService); #session = inject(AdminSessionService);
  #context = inject(BusinessContextService); #route = inject(ActivatedRoute);
  readonly statusOptions = SHOWTIME_STATUS_OPTIONS; readonly statusLabel = showtimeStatusLabel;
  showtimes = signal<MovieShowtimeAdminDto[]>([]); movies = signal<MovieAdminDto[]>([]); halls = signal<CinemaHallAdminDto[]>([]);
  loading = signal(false); saving = signal(false); error = signal(''); notice = signal(''); forbidden = signal(false);
  businessId: number | null = null; cinemaId: string | null = null; page = 1; totalPages = 1;
  editingId: string | null = null; editorOpen = false; form: ShowtimeForm = this.emptyForm();

  ngOnInit(): void {
    const scope = resolveMovieBusinessScope(this.#route.snapshot.paramMap, this.#session, this.#context);
    this.businessId = scope.businessId; this.notice.set(scope.message); this.forbidden.set(scope.forbidden);
    this.cinemaId = normalizeMovieGuid(this.#route.snapshot.paramMap.get('cinemaId') ?? this.#route.snapshot.queryParamMap.get('cinemaId'));
    if (!scope.forbidden && this.cinemaId) this.load(); else if (!this.cinemaId) this.error.set('Indica un cinemaId válido.');
  }

  load(): void {
    if (!this.cinemaId) return;
    this.loading.set(true); this.error.set('');
    forkJoin({
      showtimes: this.#api.getShowtimes({ cinemaId: this.cinemaId, page: this.page, pageSize: 25 }),
      movies: this.#api.getMovies({ page: 1, pageSize: 100, businessId: this.businessId ?? undefined }),
      halls: this.#api.getHalls(this.cinemaId),
    }).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: result => {
        if (isApiFailure(result.showtimes)) return this.error.set(result.showtimes.msg ?? 'No se pudieron cargar las funciones.');
        const paged = extractApiPaged<MovieShowtimeAdminDto>(result.showtimes);
        this.showtimes.set(paged.items); this.totalPages = paged.totalPages;
        this.movies.set(extractApiPaged<MovieAdminDto>(result.movies).items);
        this.halls.set(extractApiItems<CinemaHallAdminDto>(result.halls));
      },
      error: error => this.error.set(this.#errors.getErrorMessage(error)),
    });
  }

  applyCinema(): void {
    this.cinemaId = normalizeMovieGuid(this.cinemaId);
    if (!this.cinemaId) return this.error.set('El ID del cine debe ser un GUID válido.');
    this.page = 1;
    this.load();
  }
  create(): void { this.editingId = null; this.form = this.emptyForm(); this.editorOpen = true; }
  edit(showtime: MovieShowtimeAdminDto): void {
    this.editingId = showtime.id;
    this.form = { movieId: showtime.movieId, hallId: showtime.hallId, startsAt: this.local(showtime.startsAt), endsAt: this.local(showtime.endsAt), currency: showtime.currency, basePrice: showtime.basePrice, status: showtime.status };
    this.editorOpen = true;
  }

  save(): void {
    const payload: SaveMovieShowtimeDto = {
      ...this.form, movieId: this.form.movieId.trim(), hallId: this.form.hallId.trim(),
      startsAt: toIsoDate(this.form.startsAt), endsAt: toIsoDate(this.form.endsAt),
      currency: this.form.currency.trim(), basePrice: Number(this.form.basePrice),
    };
    const validation = validateShowtimeDto(payload);
    if (validation) return this.error.set(validation);
    const selectedMovie = this.movies().find(movie => movie.id === payload.movieId);
    if (payload.status === MovieShowtimeStatus.OnSale && selectedMovie?.status !== MovieStatus.Published) return this.error.set('Solo una película publicada puede pasar a En venta.');
    this.saving.set(true);
    const request = this.editingId ? this.#api.updateShowtime(this.editingId, payload) : this.#api.createShowtime(payload);
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => { if (isApiFailure(response)) return this.error.set(response.msg ?? 'No se pudo guardar la función.'); this.editorOpen = false; this.load(); },
      error: error => this.handleError(error),
    });
  }

  cancel(showtime: MovieShowtimeAdminDto): void {
    if (!window.confirm(`¿Cancelar la función ${showtime.id}? Fallará si tiene reservas confirmadas.`)) return;
    this.#api.cancelShowtime(showtime.id).subscribe({
      next: response => isApiFailure(response) ? this.error.set(response.msg ?? 'No se pudo cancelar.') : this.load(),
      error: error => this.handleError(error),
    });
  }

  changePage(delta: number): void { const target = this.page + delta; if (target < 1 || target > this.totalPages) return; this.page = target; this.load(); }
  private handleError(error: unknown): void { this.error.set(this.#errors.getErrorMessage(error)); if ((error as { status?: number })?.status === 409) this.load(); }
  private local(value: string): string { const date = new Date(value); const shifted = new Date(date.getTime() - date.getTimezoneOffset() * 60000); return shifted.toISOString().slice(0, 16); }
  private emptyForm(): ShowtimeForm {
    const start = new Date(Date.now() + 3600000); const end = new Date(start.getTime() + 7200000);
    return { movieId: '', hallId: '', startsAt: this.local(start.toISOString()), endsAt: this.local(end.toISOString()), currency: 'COP', basePrice: 1, status: MovieShowtimeStatus.Scheduled };
  }
}
