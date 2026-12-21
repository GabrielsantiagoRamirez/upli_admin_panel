import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { CinemaHallAdminDto, CinemaHallStatus, SaveCinemaHallDto } from '../../../core/admin-api/admin-movie.models';
import { AdminMovieService } from '../../../core/admin-api/admin-movie.service';
import { extractApiItems } from '../../../core/admin-api/admin-list.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { isApiFailure } from '../../../core/admin-api/api-response.models';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { resolveMovieBusinessScope } from '../../../core/admin-api/movie-business-context.util';
import { HALL_STATUS_OPTIONS, normalizeMovieGuid, validateHallDto } from '../../../core/admin-api/movie-status.util';

@Component({ selector: 'app-admin-halls', standalone: true, imports: [CommonModule, FormsModule, RouterLink], templateUrl: './halls.component.html', styleUrl: './halls.component.scss' })
export class HallsComponent implements OnInit {
  #api = inject(AdminMovieService); #errors = inject(ApiErrorService); #session = inject(AdminSessionService);
  #context = inject(BusinessContextService); #route = inject(ActivatedRoute);
  readonly statusOptions = HALL_STATUS_OPTIONS;
  halls = signal<CinemaHallAdminDto[]>([]); loading = signal(false); saving = signal(false);
  error = signal(''); notice = signal(''); forbidden = signal(false);
  cinemaId: string | null = null; editingId: string | null = null; editorOpen = false;
  form: SaveCinemaHallDto = this.emptyForm();

  ngOnInit(): void {
    const scope = resolveMovieBusinessScope(this.#route.snapshot.paramMap, this.#session, this.#context);
    this.notice.set(scope.message); this.forbidden.set(scope.forbidden);
    this.cinemaId = normalizeMovieGuid(this.#route.snapshot.paramMap.get('cinemaId') ?? this.#route.snapshot.queryParamMap.get('cinemaId'));
    if (!scope.forbidden && this.cinemaId) this.load();
    else if (!this.cinemaId) this.error.set('Indica un cinemaId válido.');
  }

  load(): void {
    if (!this.cinemaId) return;
    this.loading.set(true); this.error.set('');
    this.#api.getHalls(this.cinemaId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => isApiFailure(response) ? this.error.set(response.msg ?? 'No se pudieron cargar las salas.') : this.halls.set(extractApiItems<CinemaHallAdminDto>(response)),
      error: error => this.error.set(this.#errors.getErrorMessage(error)),
    });
  }

  applyCinema(): void {
    this.cinemaId = normalizeMovieGuid(this.cinemaId);
    if (!this.cinemaId) return this.error.set('El ID del cine debe ser un GUID válido.');
    this.load();
  }

  seatsRoute(hallId: string): string[] {
    return this.#session.isBusinessOwner()
      ? ['/owner', 'businesses', this.#session.getBusinessId(), 'movie', 'halls', hallId, 'seats']
      : ['/admin', 'movie', 'halls', hallId, 'seats'];
  }
  create(): void { this.editingId = null; this.form = this.emptyForm(); this.editorOpen = true; }
  edit(hall: CinemaHallAdminDto): void {
    this.editingId = hall.id;
    this.form = { name: hall.name, capacity: hall.capacity, layoutVersion: hall.layoutVersion, status: hall.status };
    this.editorOpen = true;
  }

  save(): void {
    if (!this.cinemaId) return this.error.set('Indica el cine.');
    const validation = validateHallDto(this.form);
    if (validation) return this.error.set(validation);
    const payload = { ...this.form, name: this.form.name.trim(), capacity: Number(this.form.capacity), layoutVersion: Number(this.form.layoutVersion) };
    this.saving.set(true);
    const request = this.editingId ? this.#api.updateHall(this.editingId, payload) : this.#api.createHall(this.cinemaId, payload);
    request.pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => { if (isApiFailure(response)) return this.error.set(response.msg ?? 'No se pudo guardar la sala.'); this.editorOpen = false; this.load(); },
      error: error => this.handleError(error),
    });
  }

  deactivate(hall: CinemaHallAdminDto): void {
    if (!window.confirm(`¿Inactivar la sala "${hall.name}"? Sus funciones futuras se cancelarán.`)) return;
    this.#api.deactivateHall(hall.id).subscribe({
      next: response => isApiFailure(response) ? this.error.set(response.msg ?? 'No se pudo inactivar.') : this.load(),
      error: error => this.handleError(error),
    });
  }

  private handleError(error: unknown): void { this.error.set(this.#errors.getErrorMessage(error)); if ((error as { status?: number })?.status === 409) this.load(); }
  private emptyForm(): SaveCinemaHallDto { return { name: '', capacity: 1, layoutVersion: 1, status: CinemaHallStatus.Active }; }
}
