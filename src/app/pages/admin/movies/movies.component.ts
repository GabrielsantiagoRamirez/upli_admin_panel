import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminMovieService } from '../../../core/admin-api/admin-movie.service';
import { MovieAdminDto, MovieStatus, SaveMovieDto } from '../../../core/admin-api/admin-movie.models';
import { extractApiPaged } from '../../../core/admin-api/admin-list.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { isApiFailure } from '../../../core/admin-api/api-response.models';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { resolveMovieBusinessScope } from '../../../core/admin-api/movie-business-context.util';
import { MOVIE_STATUS_OPTIONS, movieStatusLabel, validateMovieDto } from '../../../core/admin-api/movie-status.util';

@Component({
  selector: 'app-admin-movies',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './movies.component.html',
  styleUrl: './movies.component.scss',
})
export class MoviesComponent implements OnInit {
  #api = inject(AdminMovieService);
  #errors = inject(ApiErrorService);
  #session = inject(AdminSessionService);
  #context = inject(BusinessContextService);
  #route = inject(ActivatedRoute);

  readonly statusOptions = MOVIE_STATUS_OPTIONS;
  readonly statusLabel = movieStatusLabel;
  readonly isOwner = this.#session.isBusinessOwner();
  loading = signal(false);
  saving = signal(false);
  error = signal('');
  notice = signal('');
  forbidden = signal(false);
  movies = signal<MovieAdminDto[]>([]);
  page = 1;
  totalPages = 1;
  businessId: number | null = null;
  editingId: string | null = null;
  editorOpen = false;
  form = this.emptyForm();

  ngOnInit(): void {
    const scope = resolveMovieBusinessScope(this.#route.snapshot.paramMap, this.#session, this.#context);
    this.businessId = scope.businessId;
    this.forbidden.set(scope.forbidden);
    this.notice.set(scope.message);
    if (!scope.forbidden) this.load();
  }

  applyBusiness(): void {
    if (this.#session.isBusinessOwner()) return;
    if (this.businessId && this.businessId > 0) this.#context.setSelectedBusinessId(this.businessId);
    this.page = 1;
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.#api.getMovies({ page: this.page, pageSize: 25, businessId: this.businessId ?? undefined })
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: response => {
          if (isApiFailure(response)) return this.fail(response.msg ?? response.message ?? 'No se pudieron cargar las películas.');
          const result = extractApiPaged<MovieAdminDto>(response);
          this.movies.set(result.items);
          this.totalPages = result.totalPages;
        },
        error: error => this.fail(this.#errors.getErrorMessage(error)),
      });
  }

  create(): void {
    this.editingId = null;
    this.form = this.emptyForm();
    this.form.ownerBusinessId = this.businessId;
    this.editorOpen = true;
  }

  edit(movie: MovieAdminDto): void {
    this.editingId = movie.id;
    this.form = {
      ownerBusinessId: movie.ownerBusinessId ?? null,
      title: movie.title,
      description: movie.description ?? null,
      minimumAge: movie.minimumAge,
      durationMinutes: movie.durationMinutes,
      language: movie.language,
      imageUrl: movie.imageUrl ?? null,
      status: movie.status,
    };
    this.editorOpen = true;
  }

  save(): void {
    if (this.#session.isBusinessOwner()) this.form.ownerBusinessId = this.businessId;
    const validation = validateMovieDto(this.form);
    if (validation) return this.fail(validation);
    const payload: SaveMovieDto = {
      ...this.form,
      ownerBusinessId: this.form.ownerBusinessId ? Number(this.form.ownerBusinessId) : null,
      title: this.form.title.trim(),
      description: this.form.description?.trim() || null,
      language: this.form.language.trim(),
      imageUrl: this.form.imageUrl?.trim() || null,
      minimumAge: Number(this.form.minimumAge),
      durationMinutes: Number(this.form.durationMinutes),
    };
    this.saving.set(true);
    const request = this.editingId ? this.#api.updateMovie(this.editingId, payload) : this.#api.createMovie(payload);
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => {
        if (isApiFailure(response)) return this.fail(response.msg ?? response.message ?? 'No se pudo guardar la película.');
        this.editorOpen = false;
        this.load();
      },
      error: error => this.handleMutationError(error),
    });
  }

  archive(movie: MovieAdminDto): void {
    if (!window.confirm(`¿Archivar "${movie.title}"? Las funciones futuras no canceladas se cancelarán.`)) return;
    this.#api.archiveMovie(movie.id).subscribe({
      next: response => isApiFailure(response)
        ? this.fail(response.msg ?? response.message ?? 'No se pudo archivar.')
        : this.load(),
      error: error => this.handleMutationError(error),
    });
  }

  changePage(delta: number): void {
    const target = this.page + delta;
    if (target < 1 || target > this.totalPages) return;
    this.page = target;
    this.load();
  }

  private handleMutationError(error: unknown): void {
    this.fail(this.#errors.getErrorMessage(error));
    if ((error as { status?: number })?.status === 409) this.load();
  }

  private fail(message: string): void { this.error.set(message); }

  private emptyForm(): SaveMovieDto {
    return { ownerBusinessId: null, title: '', description: null, minimumAge: 0, durationMinutes: 90, language: 'Español', imageUrl: null, status: MovieStatus.Draft };
  }
}
