import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { CinemaSeatAdminDto, CinemaSeatStatus, CinemaSeatType, SaveCinemaSeatDto } from '../../../core/admin-api/admin-movie.models';
import { AdminMovieService } from '../../../core/admin-api/admin-movie.service';
import { extractApiItems } from '../../../core/admin-api/admin-list.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { isApiFailure } from '../../../core/admin-api/api-response.models';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { resolveMovieBusinessScope } from '../../../core/admin-api/movie-business-context.util';
import { normalizeMovieGuid, SEAT_STATUS_OPTIONS, SEAT_TYPE_OPTIONS, validateSeats } from '../../../core/admin-api/movie-status.util';

@Component({ selector: 'app-admin-seats', standalone: true, imports: [CommonModule, FormsModule], templateUrl: './seats.component.html', styleUrl: './seats.component.scss' })
export class SeatsComponent implements OnInit {
  #api = inject(AdminMovieService); #errors = inject(ApiErrorService); #session = inject(AdminSessionService);
  #context = inject(BusinessContextService); #route = inject(ActivatedRoute);
  readonly typeOptions = SEAT_TYPE_OPTIONS; readonly statusOptions = SEAT_STATUS_OPTIONS;
  seats = signal<SaveCinemaSeatDto[]>([]); loading = signal(false); saving = signal(false);
  error = signal(''); notice = signal(''); forbidden = signal(false);
  hallId: string | null = null; capacity = 1;

  ngOnInit(): void {
    const scope = resolveMovieBusinessScope(this.#route.snapshot.paramMap, this.#session, this.#context);
    this.notice.set(scope.message); this.forbidden.set(scope.forbidden);
    this.hallId = normalizeMovieGuid(this.#route.snapshot.paramMap.get('hallId') ?? this.#route.snapshot.queryParamMap.get('hallId'));
    this.capacity = this.positiveInteger(this.#route.snapshot.queryParamMap.get('capacity')) ?? 1;
    if (!scope.forbidden && this.hallId) this.load(); else if (!this.hallId) this.error.set('Indica un hallId válido.');
  }

  load(): void {
    if (!this.hallId) return;
    this.loading.set(true); this.error.set('');
    this.#api.getSeats(this.hallId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (isApiFailure(response)) return this.error.set(response.msg ?? 'No se pudo cargar el layout.');
        this.seats.set(extractApiItems<CinemaSeatAdminDto>(response).map(seat => ({ row: seat.row, number: seat.number, type: seat.type, status: seat.status })));
      },
      error: error => this.error.set(this.#errors.getErrorMessage(error)),
    });
  }

  applyHall(): void {
    this.hallId = normalizeMovieGuid(this.hallId);
    this.capacity = this.positiveInteger(this.capacity) ?? 1;
    if (!this.hallId) return this.error.set('El ID de sala debe ser un GUID válido.');
    this.load();
  }
  addSeat(): void {
    if (this.seats().length >= Math.min(this.capacity, 1000)) return this.error.set('El layout ya alcanzó la capacidad.');
    const current = this.seats();
    const last = current[current.length - 1];
    this.seats.set([...current, { row: last?.row ?? 'A', number: (last?.number ?? 0) + 1, type: CinemaSeatType.Standard, status: CinemaSeatStatus.Active }]);
  }
  removeSeat(index: number): void { this.seats.set(this.seats().filter((_, itemIndex) => itemIndex !== index)); }

  replace(): void {
    if (!this.hallId) return this.error.set('Indica la sala.');
    const normalized = this.seats().map(seat => ({ ...seat, row: seat.row.trim(), number: Number(seat.number) }));
    const validation = validateSeats(normalized, Number(this.capacity));
    if (validation) return this.error.set(validation);
    if (!window.confirm('¿Reemplazar todo el layout? Fallará si existen funciones futuras no canceladas.')) return;
    this.saving.set(true);
    this.#api.replaceSeats(this.hallId, { seats: normalized }).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: response => { if (isApiFailure(response)) return this.error.set(response.msg ?? 'No se pudo reemplazar el layout.'); this.load(); },
      error: error => { this.error.set(this.#errors.getErrorMessage(error)); if ((error as { status?: number })?.status === 409) this.load(); },
    });
  }

  private positiveInteger(value: unknown): number | null { const parsed = Number(value); return Number.isInteger(parsed) && parsed > 0 ? parsed : null; }
}
