import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { MovieAdmissionConsumeResponse } from '../../../core/admin-api/admin-movie.models';
import { AdminMovieService } from '../../../core/admin-api/admin-movie.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { isApiFailure } from '../../../core/admin-api/api-response.models';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { resolveMovieBusinessScope } from '../../../core/admin-api/movie-business-context.util';

@Component({ selector: 'app-movie-qr-scanner', standalone: true, imports: [CommonModule, FormsModule], templateUrl: './movie-qr-scanner.component.html', styleUrl: './movie-qr-scanner.component.scss' })
export class MovieQrScannerComponent implements OnInit {
  #api = inject(AdminMovieService); #errors = inject(ApiErrorService); #session = inject(AdminSessionService);
  #context = inject(BusinessContextService); #route = inject(ActivatedRoute);
  consuming = signal(false); error = signal(''); notice = signal(''); forbidden = signal(false);
  result = signal<MovieAdmissionConsumeResponse | null>(null);
  token = '';

  ngOnInit(): void {
    const scope = resolveMovieBusinessScope(this.#route.snapshot.paramMap, this.#session, this.#context);
    this.forbidden.set(scope.forbidden); this.notice.set(scope.message);
  }

  consume(): void {
    const token = this.token.trim();
    this.result.set(null); this.error.set('');
    if (token.length < 20) { this.token = ''; return this.error.set('El token es requerido y debe tener al menos 20 caracteres.'); }
    if (!window.confirm('¿Consumir esta admisión? La operación no se puede deshacer.')) { this.token = ''; return; }
    this.consuming.set(true);
    this.#api.consumeAdmission(token).pipe(finalize(() => { this.token = ''; this.consuming.set(false); })).subscribe({
      next: response => {
        if (isApiFailure(response)) return this.error.set(response.msg ?? response.message ?? 'No se pudo consumir la admisión.');
        const value = response.value ?? response.data;
        if (!value) return this.error.set('El servidor no devolvió el resultado del consumo.');
        this.result.set({ qrId: value.qrId, reservationId: value.reservationId, consumedAt: value.consumedAt });
      },
      error: error => this.error.set(this.#errors.getErrorMessage(error)),
    });
  }
}
