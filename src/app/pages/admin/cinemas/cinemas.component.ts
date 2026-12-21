import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { CinemaAdminDto, CinemaStatus, SaveCinemaDto } from '../../../core/admin-api/admin-movie.models';
import { AdminMovieService } from '../../../core/admin-api/admin-movie.service';
import { extractApiItems } from '../../../core/admin-api/admin-list.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { isApiFailure } from '../../../core/admin-api/api-response.models';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { resolveMovieBusinessScope } from '../../../core/admin-api/movie-business-context.util';
import { CINEMA_STATUS_OPTIONS } from '../../../core/admin-api/movie-status.util';

@Component({ selector: 'app-admin-cinemas', standalone: true, imports: [CommonModule, FormsModule, RouterLink], templateUrl: './cinemas.component.html', styleUrl: './cinemas.component.scss' })
export class CinemasComponent implements OnInit {
  #api = inject(AdminMovieService);
  #errors = inject(ApiErrorService);
  #session = inject(AdminSessionService);
  #context = inject(BusinessContextService);
  #route = inject(ActivatedRoute);
  readonly statusOptions = CINEMA_STATUS_OPTIONS;
  readonly isOwner = this.#session.isBusinessOwner();
  cinemas = signal<CinemaAdminDto[]>([]);
  loading = signal(false);
  saving = signal(false);
  error = signal('');
  notice = signal('');
  forbidden = signal(false);
  businessId: number | null = null;
  editingId: string | null = null;
  editorOpen = false;
  form: SaveCinemaDto = { businessId: 0, publicName: '', status: CinemaStatus.Active };

  ngOnInit(): void {
    const scope = resolveMovieBusinessScope(this.#route.snapshot.paramMap, this.#session, this.#context);
    this.businessId = scope.businessId;
    this.notice.set(scope.message);
    this.forbidden.set(scope.forbidden);
    if (scope.businessId && !scope.forbidden) this.load();
  }

  load(): void {
    if (!this.businessId || this.businessId <= 0) return this.error.set('Selecciona un comercio válido.');
    this.loading.set(true); this.error.set('');
    this.#api.getCinemas(this.businessId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => isApiFailure(response) ? this.error.set(response.msg ?? 'No se pudieron cargar los cines.') : this.cinemas.set(extractApiItems<CinemaAdminDto>(response)),
      error: error => this.error.set(this.#errors.getErrorMessage(error)),
    });
  }

  applyBusiness(): void {
    if (this.isOwner) return;
    if (this.businessId) this.#context.setSelectedBusinessId(this.businessId);
    this.load();
  }

  hallsRoute(cinemaId: string): string[] {
    return this.isOwner
      ? ['/owner', 'businesses', String(this.businessId), 'movie', 'cinemas', cinemaId, 'halls']
      : ['/admin', 'movie', 'cinemas', cinemaId, 'halls'];
  }

  showtimesRoute(cinemaId: string): string[] {
    return this.isOwner
      ? ['/owner', 'businesses', String(this.businessId), 'movie', 'cinemas', cinemaId, 'showtimes']
      : ['/admin', 'movie', 'cinemas', cinemaId, 'showtimes'];
  }

  create(): void {
    if (!this.businessId) return this.error.set('Selecciona un comercio.');
    this.editingId = null;
    this.form = { businessId: this.businessId, publicName: '', status: CinemaStatus.Active };
    this.editorOpen = true;
  }

  edit(cinema: CinemaAdminDto): void {
    this.editingId = cinema.id;
    this.form = { businessId: cinema.businessId, publicName: cinema.publicName, status: cinema.status };
    this.editorOpen = true;
  }

  save(): void {
    if (this.isOwner) this.form.businessId = this.businessId!;
    if (!Number.isInteger(+this.form.businessId) || +this.form.businessId <= 0) return this.error.set('El comercio es obligatorio.');
    if (!this.form.publicName.trim() || this.form.publicName.trim().length > 160) return this.error.set('El nombre público es obligatorio y admite máximo 160 caracteres.');
    const payload = { ...this.form, businessId: Number(this.form.businessId), publicName: this.form.publicName.trim() };
    this.saving.set(true);
    const request = this.editingId ? this.#api.updateCinema(this.editingId, payload) : this.#api.createCinema(payload);
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => {
        if (isApiFailure(response)) return this.error.set(response.msg ?? 'No se pudo guardar el cine.');
        this.editorOpen = false; this.load();
      },
      error: error => this.handleError(error),
    });
  }

  deactivate(cinema: CinemaAdminDto): void {
    if (!window.confirm(`¿Inactivar "${cinema.publicName}"? Sus funciones futuras se cancelarán.`)) return;
    this.#api.deactivateCinema(cinema.id).subscribe({
      next: response => isApiFailure(response) ? this.error.set(response.msg ?? 'No se pudo inactivar.') : this.load(),
      error: error => this.handleError(error),
    });
  }

  private handleError(error: unknown): void {
    this.error.set(this.#errors.getErrorMessage(error));
    if ((error as { status?: number })?.status === 409) this.load();
  }
}
