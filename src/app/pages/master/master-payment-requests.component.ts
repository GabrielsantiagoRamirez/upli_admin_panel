import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiErrorService } from '../../core/admin-api/api-error.service';
import { PaymentRequest, PaymentRequestStatus, PaymentTokenIssued } from '../../core/admin-api/master-kids.models';
import { MasterKidsService } from '../../core/admin-api/master-kids.service';
import { apiValue, createIntentKey, validateCoordinates } from '../../core/admin-api/master-kids.util';
import { KidsPaymentRealtimeService } from '../../core/admin-api/kids-payment-realtime.service';

@Component({selector:'app-master-payment-requests',standalone:true,imports:[CommonModule,FormsModule],template:`
<main class="page"><h1>Solicitudes de pago</h1><p>La bandeja puede contener estados no pendientes; las acciones se habilitan por estado real.</p>
@if(error()){<div class="error">{{error()}}</div>}<button (click)="load()">Actualizar</button>
<div class="table"><table><thead><tr><th>Solicitante</th><th>Comercio</th><th>Monto</th><th>Estado</th><th>Vence</th><th></th></tr></thead><tbody>
@for(r of requests();track r.id){<tr><td>{{r.requesterName}}<small>{{r.requesterUsername}}</small></td><td>{{r.businessId||'—'}}</td><td>{{r.amount|currency:r.currency}}</td><td>{{r.statusLabel}}</td><td>{{r.expiresAt|date:'short'}}</td><td>
@if(r.status===pending){<button (click)="approve(r)">Aprobar</button><button (click)="reject(r)">Rechazar</button>}
@if(r.status===approved){<button (click)="issue(r)">Emitir autorización</button>}@if(r.businessId){<button (click)="loadPolicy(r)">Policy</button>}</td></tr>}</tbody></table></div>
@if(policyRequest();as r){<section class="panel"><h2>Policy comercio {{r.businessId}}</h2><pre>{{policy()|json}}</pre><input type="number" min="1" [(ngModel)]="policyVersion" placeholder="Versión"><button (click)="acceptPolicy()">Aceptar policy vigente</button><button (click)="closePolicy()">Cerrar</button></section>}
<section class="panel realtime"><h2>Estado de payment session</h2><input maxlength="100" [(ngModel)]="publicSessionId" placeholder="Public Session ID"><button (click)="startRealtime()">Monitorear</button><button (click)="stopRealtime()">Detener</button>
@if(realtime.sessionId()){<p><b>{{realtime.terminalStatus()||(realtime.connected()?'En seguimiento':'Reconectando')}}</b> · cursor {{realtime.cursor()}}</p>}
@if(realtime.error()){<small>{{realtime.error()}}</small>}@for(event of realtime.events().slice(-10);track event.cursor){<p>{{event.type}} · {{event.createdAt|date:'medium'}}</p>}</section>
<section class="panel"><h2>Validar / ejecutar autorización</h2><input type="password" autocomplete="off" maxlength="256" [(ngModel)]="credentials.token" placeholder="Token"><input type="password" autocomplete="off" minlength="6" maxlength="12" [(ngModel)]="credentials.pin" placeholder="PIN"><input type="number" [(ngModel)]="latitude" placeholder="Latitud (opcional)"><input type="number" [(ngModel)]="longitude" placeholder="Longitud (opcional)"><button (click)="validate()">Validar</button><button (click)="execute()">Ejecutar</button><button (click)="clearCredentials()">Limpiar</button></section>
@if(secret();as s){<div class="backdrop"><section class="secret"><h2>Secreto de una sola lectura</h2><p>No existe endpoint de recuperación. Caduca {{s.expiresAt|date:'mediumTime'}}.</p>@if(s.secretShown){<p>Token: <code>{{s.token}}</code></p><p>PIN: <code>{{s.pin}}</code></p>}@else{<p>La autorización ya existía; el secreto no se revela nuevamente.</p>}<button (click)="closeSecret()">Cerrar y borrar</button></section></div>}
</main>`,styles:[`.page{padding:24px;display:grid;gap:16px}.table{overflow:auto}table{width:100%;border-collapse:collapse}th,td{padding:10px;border-bottom:1px solid #ddd;text-align:left}small{display:block}.panel{padding:16px;border:1px solid #ddd;border-radius:14px;display:flex;flex-wrap:wrap;gap:10px}.error{background:#fee;color:#900;padding:12px}.backdrop{position:fixed;inset:0;background:#000a;display:grid;place-items:center;z-index:1000}.secret{background:#fff;color:#111;padding:28px;border-radius:16px;max-width:600px}.secret code{word-break:break-all}.secret p,.secret h2{color:#111}`]})
export class MasterPaymentRequestsComponent implements OnInit,OnDestroy {
 private readonly api=inject(MasterKidsService);private readonly errors=inject(ApiErrorService);readonly pending=PaymentRequestStatus.Pending;readonly approved=PaymentRequestStatus.Approved;
 readonly realtime=inject(KidsPaymentRealtimeService);
 readonly requests=signal<PaymentRequest[]>([]);readonly error=signal('');readonly secret=signal<PaymentTokenIssued|null>(null);readonly policy=signal<Record<string,unknown>|null>(null);readonly policyRequest=signal<PaymentRequest|null>(null);
 credentials={token:'',pin:''};latitude:number|null=null;longitude:number|null=null;policyVersion=1;publicSessionId='';private issueKeys=new Map<string, string>();private policyKey='';private executeKey='';
 ngOnInit():void{this.load();}ngOnDestroy():void{this.realtime.stop();this.publicSessionId='';this.closeSecret();this.clearCredentials();this.issueKeys.clear();this.policyKey='';this.executeKey='';}
 load():void{this.api.paymentInbox().subscribe({next:r=>{try{this.requests.set(apiValue(r));}catch(e){this.error.set(String(e));}},error:e=>this.fail(e)});}
 approve(r:PaymentRequest):void{if(r.status!==this.pending)return;this.api.approvePayment(r.id).subscribe({next:()=>this.load(),error:e=>this.fail(e)});}
 reject(r:PaymentRequest):void{if(r.status!==this.pending)return;const reason=prompt('Motivo del rechazo (máx. 300):','')?.trim();if(reason)this.api.rejectPayment(r.id,reason.slice(0,300)).subscribe({next:()=>this.load(),error:e=>this.fail(e)});}
 issue(r:PaymentRequest):void{const key=String(r.id);if(!this.issueKeys.has(key))this.issueKeys.set(key,createIntentKey(`issue-${key}`));this.api.issueToken(r.id,this.issueKeys.get(key)!).subscribe({next:x=>{try{this.secret.set(apiValue(x));}catch(e){this.error.set(String(e));}},error:e=>this.fail(e)});}
 closeSecret():void{this.secret.set(null);}
 loadPolicy(r:PaymentRequest):void{if(!r.businessId)return;this.policyRequest.set(r);this.policyKey=createIntentKey(`policy-${r.id}`);this.api.reservationPolicy(r.businessId).subscribe({next:x=>{try{const p=apiValue(x);this.policy.set(p);this.policyVersion=Number(p.policyVersion??p.version??1);}catch(e){this.error.set(String(e));}},error:e=>this.fail(e)});}
 acceptPolicy():void{const r=this.policyRequest();if(!r?.businessId)return;this.api.acceptReservationPolicy(r.id,r.businessId,this.policyVersion,this.policyKey).subscribe({next:()=>this.closePolicy(),error:e=>this.fail(e)});}
 closePolicy():void{this.policy.set(null);this.policyRequest.set(null);this.policyKey='';}
 startRealtime():void{if(this.publicSessionId.trim())this.realtime.start(this.publicSessionId);}
 stopRealtime():void{this.realtime.stop();}
 validate():void{if(!this.validCredentials())return;this.api.validateToken({...this.credentials}).subscribe({next:()=>this.clearCredentials(),error:e=>this.fail(e)});}
 execute():void{if(!this.validCredentials())return;if((this.latitude==null)!==(this.longitude==null)){this.error.set('Latitud y longitud deben enviarse juntas.');return;}if(this.latitude!=null){const issue=validateCoordinates(this.latitude,this.longitude);if(issue){this.error.set(issue);return;}}if(!this.executeKey)this.executeKey=createIntentKey('execute');this.api.executePayment({...this.credentials,idempotencyKey:this.executeKey,latitude:this.latitude??undefined,longitude:this.longitude??undefined}).subscribe({next:()=>{this.clearCredentials();this.executeKey='';this.load();},error:e=>this.fail(e)});}
 clearCredentials():void{this.credentials.token='';this.credentials.pin='';this.latitude=null;this.longitude=null;}
 private validCredentials():boolean{if(!this.credentials.token||this.credentials.pin.length<6){this.error.set('Token y PIN (6..12) son requeridos.');return false;}return true;}
 private fail(e:unknown):void{this.error.set(this.errors.getErrorMessage(e));}
}
