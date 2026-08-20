import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { ApiErrorService } from '../../core/admin-api/api-error.service';
import { KidDeviceRegistration } from '../../core/admin-api/master-kids.models';
import { MasterKidsService } from '../../core/admin-api/master-kids.service';
import { apiValue, contextualKidsError, isKidsConflict } from '../../core/admin-api/master-kids.util';

@Component({selector:'app-master-kid-devices',standalone:true,imports:[CommonModule,FormsModule],template:`
<main class="page"><h1>Dispositivos Kids</h1><p>Operación exclusiva del tutor Master. El backend valida autoridad y máximo de dispositivos.</p>
@if(checkingRole()){<p>Verificando relación con el menor…</p>}@else if(!isPrimary()){
<div class="error">Esta relación es de administrador secundario. Los dispositivos solo están disponibles para el tutor Master.</div>
}@else{
<section class="panel"><h2>Preregistrar</h2><input required maxlength="128" [(ngModel)]="draft.firebaseUid" placeholder="Firebase UID"><input required maxlength="160" [(ngModel)]="draft.deviceId" placeholder="Device ID"><input maxlength="30" [(ngModel)]="draft.platform" placeholder="Plataforma"><input maxlength="30" [(ngModel)]="draft.appVersion" placeholder="Versión"><button (click)="preregister()" [disabled]="busy()">Preregistrar</button></section>
<section class="panel"><label>Estado <select [(ngModel)]="state"><option value="">Todos</option><option value="pending">Pendiente</option><option value="approved">Aprobado</option><option value="revoked">Revocado</option></select></label><label>Plataforma <input [(ngModel)]="platform"></label></section>
@if(error()){<div class="error">{{error()}}</div>}@if(loading()){<p>Cargando…</p>}@else{<div class="table"><table><thead><tr><th>Dispositivo</th><th>Plataforma</th><th>Versión</th><th>Estado</th><th>Registro</th><th>Aprobación</th><th>Última actividad</th><th></th></tr></thead><tbody>
@for(d of filtered();track d.id){<tr><td>{{d.deviceId}}</td><td>{{d.platform||'—'}}</td><td>{{d.appVersion||'—'}}</td><td>{{status(d)}}</td><td>{{d.registeredAt|date:'short'}}</td><td>{{d.approvedAt|date:'short'}}</td><td>{{d.lastSeenAt|date:'short'}}</td><td>@if(!d.revoked&&!d.approved){<button (click)="approve(d)">Aprobar</button>}@if(!d.revoked){<button class="danger" (click)="revoke(d)">Revocar</button>}</td></tr>}</tbody></table></div>}}</main>`,
styles:[`.page{padding:24px;display:grid;gap:16px}.panel{padding:16px;border:1px solid #ddd;border-radius:14px;display:flex;gap:10px;flex-wrap:wrap}.table{overflow:auto}table{width:100%;border-collapse:collapse}th,td{padding:10px;border-bottom:1px solid #ddd}.danger{background:#a00;color:#fff}.error{color:#900;background:#fee;padding:12px}`]})
export class MasterKidDevicesComponent implements OnInit {
 private readonly api=inject(MasterKidsService);private readonly errors=inject(ApiErrorService);private readonly id=inject(ActivatedRoute).snapshot.paramMap.get('kidId')??'';
 readonly devices=signal<KidDeviceRegistration[]>([]);readonly loading=signal(false);readonly busy=signal(false);readonly error=signal('');readonly checkingRole=signal(true);readonly isPrimary=signal(false);
 draft={firebaseUid:'',deviceId:'',platform:'',appVersion:''};state='';platform='';
 ngOnInit():void{this.api.child(this.id).subscribe({next:r=>{try{this.isPrimary.set(apiValue(r).isPrimaryGuardian);if(this.isPrimary())this.load();}catch(e){this.error.set(String(e));}this.checkingRole.set(false);},error:e=>{this.checkingRole.set(false);this.fail(e);}});} status(d:KidDeviceRegistration):string{return d.revoked?'Revocado':d.approved?'Aprobado':'Pendiente';}
 filtered():KidDeviceRegistration[]{return this.devices().filter(d=>(!this.state||this.state===this.status(d).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''))&&(!this.platform||(d.platform??'').toLowerCase().includes(this.platform.toLowerCase())));}
 load():void{this.loading.set(true);this.api.devices(this.id).pipe(finalize(()=>this.loading.set(false))).subscribe({next:r=>{try{this.devices.set(apiValue(r));}catch(e){this.error.set(String(e));}},error:e=>this.fail(e,false)});}
 preregister():void{if(!this.draft.firebaseUid||!this.draft.deviceId)return;this.act(this.api.preregisterDevice(this.id,this.draft),()=>{this.draft={firebaseUid:'',deviceId:'',platform:'',appVersion:''};this.load();});}
 approve(d:KidDeviceRegistration):void{this.act(this.api.approveDevice(this.id,d.id));}
 revoke(d:KidDeviceRegistration):void{if(confirm('Revocar impedirá refrescar la sesión de este dispositivo. ¿Continuar?'))this.act(this.api.revokeDevice(this.id,d.id));}
 private act(obs:ReturnType<MasterKidsService['approveDevice']>,done:()=>void=()=>this.load()):void{this.busy.set(true);obs.pipe(finalize(()=>this.busy.set(false))).subscribe({next:()=>done(),error:e=>this.fail(e)});}
 private fail(e:unknown,reloadOnConflict=true):void{const fallback=this.errors.getErrorMessage(e);this.error.set(contextualKidsError(e,'operar los dispositivos Kids',fallback));if(reloadOnConflict&&isKidsConflict(e))this.load();}
}
