import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { MasterKidsService } from '../../core/admin-api/master-kids.service';
import { MasterDashboard } from '../../core/admin-api/master-kids.models';
import { apiValue } from '../../core/admin-api/master-kids.util';
import { ApiErrorService } from '../../core/admin-api/api-error.service';

@Component({
  selector: 'app-master-dashboard',
  standalone: true,
  imports: [CommonModule],
  template: `
    <main class="master-page"><header><p>TUTOR MASTER · KIDS V2</p><h1>Panel familiar</h1></header>
    @if (loading()) { <p>Cargando indicadores…</p> }
    @else if (error()) { <div class="error">{{ error() }}</div> }
    @else {
    @if (data(); as d) {
      <section class="cards">
        <article><small>Saldo disponible</small><strong>{{ d.availableBalance | currency:d.currency }}</strong></article>
        <article><small>Solicitudes pendientes</small><strong>{{ d.pendingRequests }}</strong></article>
        <article><small>Aprobadas</small><strong>{{ d.approvedRequests }}</strong></article>
        <article><small>Rechazadas</small><strong>{{ d.rejectedRequests }}</strong></article>
        <article><small>Intentos de pago</small><strong>{{ d.paymentAttempts }}</strong></article>
        <article><small>Intentos restrictivos</small><strong>{{ d.restrictiveAttempts }}</strong></article>
        <article><small>Cuentas bloqueadas</small><strong>{{ d.blockedAccounts }}</strong></article>
        <article><small>Promedio de aprobación</small><strong>{{ d.averageApprovalMinutes ?? '—' }} min</strong></article>
      </section>
      <section class="grid">
        <article><h2>Comercios frecuentes</h2>@if(!d.frequentBusinesses.length){<p>Sin datos.</p>}@else{@for(item of d.frequentBusinesses;track $index){<pre>{{ item | json }}</pre>}}</article>
        <article><h2>Ubicaciones autorizadas</h2>@if(!d.authorizedLocations.length){<p>Sin datos.</p>}@else{@for(item of d.authorizedLocations;track $index){<pre>{{ item | json }}</pre>}}</article>
        <article><h2>Alertas</h2><pre>{{ d.alerts | json }}</pre></article>
        <article><h2>Gasto por categoría</h2><pre>{{ d.spendByCategory | json }}</pre></article>
      </section>
      <small>Actualizado {{ d.generatedAt | date:'medium' }}</small>
    }}</main>`,
  styles: [`.master-page{padding:24px;display:grid;gap:18px}.cards,.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px}article{padding:18px;border:1px solid #ddd;border-radius:14px;background:var(--app-container)}strong{display:block;font-size:1.6rem;margin-top:8px}.error{padding:14px;background:#fee;color:#900;border-radius:10px}pre{white-space:pre-wrap;overflow-wrap:anywhere}`],
})
export class MasterDashboardComponent implements OnInit {
  private readonly api = inject(MasterKidsService);
  private readonly errors = inject(ApiErrorService);
  readonly data = signal<MasterDashboard | null>(null);
  readonly loading = signal(true);
  readonly error = signal('');
  ngOnInit(): void {
    this.api.dashboard().pipe(finalize(() => this.loading.set(false))).subscribe({
      next: r => { try { this.data.set(apiValue(r)); } catch (e) { this.error.set(String(e)); } },
      error: e => this.error.set(this.errors.getErrorMessage(e)),
    });
  }
}
