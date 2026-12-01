import { HttpClient } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { buildApiUrl } from '../../../core/admin-api/api-url.util';

interface BankAccount {
  id: string | null;
  bank: string | null;
  type: string | null;
  currency: string | null;
  numberMask: string | null;
}

interface BankPage {
  accounts: BankAccount[];
  page: number;
  hasNext: boolean;
}

@Component({
  standalone: true,
  template: `
    <h1>Cuentas bancarias de Chile</h1>
    <p>Consulta las cuentas vinculadas a la empresa configurada en Tupana.</p>
    <button type="button" [disabled]="busy()" (click)="load(1)">Actualizar</button>
    <button type="button" [disabled]="busy()" (click)="connect()">Vincular banco</button>
    @if (connectUrl(); as url) {
      <p><a [href]="url" target="_blank" rel="noopener noreferrer">Abrir Tupana Connect</a></p>
      <p>Después de completar el proceso en Tupana, vuelve aquí y actualiza el listado.</p>
    }
    @if (busy()) { <p role="status">Esperando respuesta de Tupana…</p> }
    @if (error()) { <p role="alert">{{ error() }}</p> }
    @if (data(); as result) {
      @if (!result.accounts.length) { <p>No hay cuentas vinculadas para esta página.</p> }
      @for (account of result.accounts; track $index) {
        <p>{{ account.bank || 'Banco' }} · {{ account.type || 'Cuenta' }}
          @if (account.numberMask) { · {{ account.numberMask }} }
          @if (account.currency) { · {{ account.currency }} }
        </p>
      }
      <button type="button" [disabled]="busy() || result.page === 1"
        (click)="load(result.page - 1)">Anterior</button>
      <button type="button" [disabled]="busy() || !result.hasNext"
        (click)="load(result.page + 1)">Siguiente</button>
    }
  `,
})
export class TupanaBankAccountsComponent implements OnInit {
  private readonly http = inject(HttpClient);
  readonly data = signal<BankPage | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly connectUrl = signal('');

  ngOnInit(): void {
    this.load(1);
  }

  connect(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.connectUrl.set('');
    this.http.post<{ value: { url: string } }>(
      buildApiUrl('admin/trans-conecta/tupana/connect-sessions'), {},
    ).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: response => this.connectUrl.set(response.value.url),
      error: error => this.error.set(error.status === 503
        ? 'Falta configurar la empresa chilena en el servidor.'
        : 'No pudimos abrir Tupana Connect.'),
    });
  }

  load(page: number): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.data.set(null);
    this.http.get<{ value: BankPage }>(buildApiUrl('admin/trans-conecta/tupana/bank-accounts'), {
      params: { page },
    }).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: response => this.data.set(response.value),
      error: error => this.error.set(error.status === 503
        ? 'La conexión con Tupana está pendiente de configurar.'
        : 'No pudimos consultar las cuentas bancarias.'),
    });
  }
}
