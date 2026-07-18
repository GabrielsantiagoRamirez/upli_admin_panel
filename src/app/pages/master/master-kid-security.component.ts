import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiErrorService } from '../../core/admin-api/api-error.service';
import { KidSecurityAttempt, KidsSecurityStatus } from '../../core/admin-api/master-kids.models';
import { MasterKidsService } from '../../core/admin-api/master-kids.service';
import { apiValue } from '../../core/admin-api/master-kids.util';

@Component({selector:'app-master-kid-security',standalone:true,imports:[CommonModule,FormsModule],template:`
<main class="page"><h1>Seguridad Kids</h1><p>Resetear intentos y desbloquear todo son operaciones distintas.</p>
@if(error()){<div class="error">{{error()}}</div>}@if(status();as s){<section class="status"><b>Estado: {{s.status}}</b><span>Login {{s.loginLocked?'bloqueado':'activo'}}</span><span>Wallet {{s.walletLocked?'bloqueada':'activa'}}</span><span>Tarjetas {{s.cardsLocked?'bloqueadas':'activas'}}</span><span>NFC {{s.nfcInstrumentsLocked?'bloqueado':'activo'}}</span></section>}
<section class="actions"><button (click)="reset()">Resetear intentos</button><input maxlength="300" [(ngModel)]="reason" placeholder="Motivo de seguridad"><button class="danger" (click)="blockAll()">Bloquear todo</button><button (click)="unblockAll()">Desbloquear todo</button></section>
<section><h2>Intentos (máximo backend: 500)</h2>@if(!attempts().length){<p>Sin intentos registrados.</p>}@else{<table><thead><tr><th>Tipo</th><th>Código</th><th>Recurso</th><th>Restrictivo</th><th>Fecha</th></tr></thead><tbody>@for(a of attempts();track a.id){<tr><td>{{a.attemptType}}</td><td>{{a.reasonCode||'—'}}</td><td>{{a.resourceId||'—'}}</td><td>{{a.restrictive?'Sí':'No'}}</td><td>{{a.createdAt|date:'medium'}}</td></tr>}</tbody></table>}</section></main>`,
styles:[`.page{padding:24px;display:grid;gap:16px}.status,.actions{display:flex;gap:12px;flex-wrap:wrap;padding:16px;border:1px solid #ddd;border-radius:14px}.danger{background:#a00;color:#fff}table{width:100%;border-collapse:collapse}th,td{padding:10px;border-bottom:1px solid #ddd;text-align:left}.error{background:#fee;color:#900;padding:12px}`]})
export class MasterKidSecurityComponent implements OnInit {
 private readonly api=inject(MasterKidsService);private readonly errors=inject(ApiErrorService);private readonly id=inject(ActivatedRoute).snapshot.paramMap.get('kidId')??'';
 readonly attempts=signal<KidSecurityAttempt[]>([]);readonly status=signal<KidsSecurityStatus|null>(null);readonly error=signal('');reason='';
 ngOnInit():void{this.load();}load():void{this.api.attempts(this.id).subscribe({next:r=>{try{this.attempts.set(apiValue(r));}catch(e){this.error.set(String(e));}},error:e=>this.fail(e)});}
 reset():void{if(confirm('¿Resetear intentos y rehabilitar login? Esto no equivale a desbloquear todo.'))this.api.resetAttempts(this.id).subscribe({next:r=>{try{this.status.set(apiValue(r));this.load();}catch(e){this.error.set(String(e));}},error:e=>this.fail(e)});}
 blockAll():void{if(!this.reason.trim()){this.error.set('Indica un motivo.');return;}if(confirm('CONFIRMACIÓN REFORZADA: se bloquearán login, wallet, tarjetas, NFC y tokens. ¿Continuar?'))this.api.blockAll(this.id,this.reason).subscribe({next:r=>{this.status.set(apiValue(r));this.reason='';},error:e=>this.fail(e)});}
 unblockAll():void{if(!this.reason.trim()){this.error.set('Indica un motivo.');return;}if(confirm('¿Desbloquear todos los instrumentos?'))this.api.unblockAll(this.id,this.reason).subscribe({next:r=>{this.status.set(apiValue(r));this.reason='';},error:e=>this.fail(e)});}
 private fail(e:unknown):void{this.error.set(this.errors.getErrorMessage(e));}
}
