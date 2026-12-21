import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize, Observable } from 'rxjs';
import { ApiErrorService } from '../../core/admin-api/api-error.service';
import { ApiResponse } from '../../core/admin-api/api-response.models';
import { apiValue, createIntentKey } from '../../core/admin-api/master-kids.util';
import {
  canApproveMovieRequest, canCancelMovieRequest, canRejectMovieRequest,
  CreateMovieRequest, MovieRequest, MovieRequestStatus,
} from '../../core/admin-api/master-movie.models';
import { MasterMovieService } from '../../core/admin-api/master-movie.service';

@Component({
  selector: 'app-master-movie-client',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
  <main class="page">
    <header><h1>Solicitudes Chat/Movie</h1>
      <p>Operaciones personales mediante los aliases documentados. No es una vista administrativa global.</p>
    </header>
    @if (error()) { <div class="error">{{ error() }}</div> }
    @if (notice()) { <div class="notice">{{ notice() }}</div> }

    <section><h2>Crear solicitud</h2>
      <div class="grid">
        <label>Conversation/chat ID <input [(ngModel)]="conversationId" type="number" min="1"></label>
        <label>Showtime ID <input [(ngModel)]="showtimeId" placeholder="GUID de función"></label>
        <label>Tickets <input [(ngModel)]="ticketCount" type="number" min="1" max="20"></label>
      </div>
      <button [disabled]="busy()" (click)="createRequest()">Crear solicitud</button>
      <p class="hint">El documento no publica rutas exactas para catálogo o funciones. El showtime ID debe provenir de otra superficie contractual.</p>
    </section>

    <section><h2>Solicitudes conocidas</h2>
      <div class="row"><input [(ngModel)]="lookupRequestId" placeholder="GUID de solicitud">
        <button [disabled]="busy()" (click)="lookupRequest()">Consultar</button></div>
      <p class="hint">No existe un endpoint documentado para listar requests. Solo aparecen las creadas o consultadas por GUID durante esta sesión.</p>
      @for (request of requests(); track request.id) { <article>
        <b>{{ request.id }}</b> · {{ requestStatus(request.status) }} · {{ request.ticketCount }} tickets ·
        {{ request.amount | currency:request.currency }}
        <div class="row">
          @if (canApprove(request.status)) { <button (click)="approve(request)">Aprobar con WALLET</button> }
          @if (canReject(request.status)) {
            <input [(ngModel)]="rejectReason" maxlength="500" placeholder="Motivo opcional">
            <button (click)="reject(request)">Rechazar</button>
          }
          @if (canCancel(request.status)) { <button (click)="cancel(request)">Cancelar</button> }
        </div>
      </article> } @empty { <p>No hay solicitudes conocidas.</p> }
    </section>

    <section class="contract"><h2>Reserva, asientos, pago y QR</h2>
      <p>No disponibles en esta pantalla: <code>docs/Admin_Update.md</code> describe sus estados, pero no publica rutas cliente exactas para
        catálogo, funciones, asientos, creación de reserva, pago o emisión de QR. No se simulan ni se llaman endpoints inferidos.</p>
      <p>El pago Movie, cuando exista un contrato de rutas explícito, deberá seguir usando únicamente <b>WALLET = 1</b>.</p>
    </section>
  </main>`,
  styles: [`.page{padding:24px;display:grid;gap:18px}.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.grid{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}section,article{padding:16px;border:1px solid #ddd;border-radius:12px}article{margin-top:10px}.error{background:#fee;color:#900;padding:12px}.notice{background:#eef8ff;padding:12px}.hint{color:#666}.contract{background:#fff8e8}`],
})
export class MasterMovieClientComponent {
  private readonly api = inject(MasterMovieService);
  private readonly errors = inject(ApiErrorService);
  readonly requests = signal<MovieRequest[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly canApprove = canApproveMovieRequest;
  readonly canReject = canRejectMovieRequest;
  readonly canCancel = canCancelMovieRequest;
  conversationId?: number;
  showtimeId = '';
  ticketCount = 1;
  lookupRequestId = '';
  rejectReason = '';
  private createKey = '';

  createRequest(): void {
    if (!this.createKey) this.createKey = createIntentKey('movie-request');
    const body: CreateMovieRequest = {
      conversationId: this.conversationId,
      chatId: this.conversationId,
      showtimeId: this.showtimeId.trim(),
      ticketCount: this.ticketCount,
      tickets: this.ticketCount,
      idempotencyKey: this.createKey,
    };
    this.tryRun(() => this.api.createRequest(body), value => {
      this.upsert(value);
      this.createKey = '';
      this.notice.set('Solicitud creada y confirmada por el servidor.');
    });
  }

  lookupRequest(): void {
    const id = this.lookupRequestId.trim();
    if (!id) return this.error.set('Ingresa el GUID de la solicitud.');
    this.run(this.api.getRequest(id), value => this.upsert(value));
  }

  approve(request: MovieRequest): void {
    this.run(this.api.approveRequest(request.id), value => this.upsert(value), request.id);
  }

  reject(request: MovieRequest): void {
    this.tryRun(() => this.api.rejectRequest(request.id, this.rejectReason), value => {
      this.upsert(value);
      this.rejectReason = '';
    }, request.id);
  }

  cancel(request: MovieRequest): void {
    this.run(this.api.cancelRequest(request.id), value => this.upsert(value), request.id);
  }

  requestStatus(status: MovieRequestStatus): string {
    return MovieRequestStatus[status] ?? String(status);
  }

  private upsert(value: MovieRequest): void {
    this.requests.update(items => [value, ...items.filter(item => item.id !== value.id)]);
  }

  private reload(id: string): void {
    this.api.getRequest(id).subscribe({
      next: response => { try { this.upsert(apiValue(response)); } catch { /* conserva el error original */ } },
    });
  }

  private tryRun<T>(factory: () => Observable<ApiResponse<T>>, success: (value: T) => void, reloadId?: string): void {
    try { this.run(factory(), success, reloadId); }
    catch (error) { this.error.set(error instanceof Error ? error.message : 'Entrada inválida.'); }
  }

  private run<T>(source: Observable<ApiResponse<T>>, success: (value: T) => void, reloadId?: string): void {
    this.error.set('');
    this.notice.set('');
    this.busy.set(true);
    source.pipe(finalize(() => this.busy.set(false))).subscribe({
      next: response => {
        try { success(apiValue(response)); }
        catch (error) { this.error.set(error instanceof Error ? error.message : String(error)); }
      },
      error: error => {
        this.error.set(this.errors.getErrorMessage(error));
        const status = error instanceof HttpErrorResponse ? error.status : 0;
        if (status === 409 && reloadId) {
          this.notice.set('Conflicto de estado: se recargó la solicitud.');
          this.reload(reloadId);
        } else if (status === 410) {
          this.notice.set('La solicitud Movie venció.');
          if (reloadId) this.reload(reloadId);
        } else if (status === 422) {
          this.notice.set('El backend rechazó el procesamiento; se conserva el contexto para corregir o reintentar.');
        }
      },
    });
  }
}
