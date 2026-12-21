import { CurrencyPipe } from '@angular/common';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { buildApiUrl } from '../../../core/admin-api/api-url.util';

interface PayMovement {
  id: string;
  recipientName: string;
  operation: string;
  status: string;
  totalClp: number;
  providerReference?: string;
  receiptId?: string;
}

@Component({
  standalone: true,
  imports: [CurrencyPipe],
  template: `
    <h1>Trans Conecta Pay</h1>
    <form (submit)="search($event, reference.value)">
      <label for="pay-reference">Referencia de la operación</label>
      <input id="pay-reference" #reference type="search" maxlength="100" />
      <button type="submit" [disabled]="loading()">Consultar</button>
    </form>
    @if (loading()) { <p role="status">Consultando movimientos…</p> }
    @if (error()) { <p role="alert">{{ error() }}</p> }
    @if (searched() && !error() && !loading() && rows().length === 0) {
      <p>No hay movimientos para los criterios indicados.</p>
    }
    @if (rows().length) {
      <div class="table-wrapper">
        <table>
          <thead><tr>
            <th scope="col">Referencia</th><th scope="col">Destinatario</th>
            <th scope="col">Operación</th><th scope="col">Estado</th><th scope="col">Total</th>
            <th scope="col">Proveedor</th><th scope="col">Comprobante</th>
          </tr></thead>
          <tbody>
            @for (row of rows(); track row.id) {
              <tr><td>{{ row.id }}</td><td>{{ row.recipientName }}</td>
                <td>{{ row.operation }}</td><td>{{ row.status }}</td>
                <td>{{ row.totalClp | currency:'CLP':'code':'1.0-0' }}</td>
                <td>{{ row.providerReference }}</td><td>{{ row.receiptId }}</td></tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
  styles: [`
    form { display: flex; flex-wrap: wrap; gap: .75rem; align-items: center; margin: 1rem 0; }
    input, button { padding: .55rem .75rem; }
    .table-wrapper { overflow-x: auto; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: .75rem; text-align: start; border-bottom: 1px solid #7774; }
  `],
})
export class TransConectaPayComponent {
  private readonly http = inject(HttpClient);
  readonly rows = signal<PayMovement[]>([]);
  readonly error = signal('');
  readonly loading = signal(false);
  readonly searched = signal(false);

  search(event: Event, reference: string): void {
    event.preventDefault();
    if (this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    this.rows.set([]);
    let params = new HttpParams().set('pageSize', 50);
    if (reference.trim()) params = params.set('reference', reference.trim());
    this.http.get<ApiResponse<{items: PayMovement[]}>>(
      buildApiUrl('trans-conecta/admin/pay/movements'), { params },
    ).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        const records = (response.value ?? response.data)?.items;
        if (Array.isArray(records)) {
          this.rows.set(records);
        } else {
          this.error.set('La API devolvió una respuesta inesperada.');
        }
        this.searched.set(true);
      },
      error: () => this.error.set('No pudimos consultar los movimientos de Trans Conecta Pay.'),
    });
  }
}
