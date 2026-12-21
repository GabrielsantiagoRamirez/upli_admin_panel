import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ApiErrorService } from '../../core/admin-api/api-error.service';
import { ChildProfile, ChildProfileRequest } from '../../core/admin-api/master-kids.models';
import { MasterKidsService } from '../../core/admin-api/master-kids.service';
import { apiValue, contextualKidsError, isKidsConflict } from '../../core/admin-api/master-kids.util';

@Component({
  selector:'app-master-kid-detail',standalone:true,imports:[CommonModule,FormsModule,RouterLink],
  template:`
  <main class="page">
    <a routerLink="/master/kids">← Menores</a>
    <h1>Detalle del menor</h1>
    @if (error()) { <div class="error">{{ error() }}</div> }
    @if (kid(); as k) {
      <p><b>Autoridad UI:</b> {{ k.isPrimaryGuardian ? 'Tutor Master (IsPrimaryGuardian)' : 'Administrador secundario (CanManageChild)' }}</p>
      <form class="panel" (ngSubmit)="save()">
        <input required maxlength="50" name="firstName" [(ngModel)]="form.firstName">
        <input required maxlength="50" name="lastName" [(ngModel)]="form.lastName">
        <input required type="date" name="birthDate" [(ngModel)]="form.birthDate">
        <select name="relationshipType" [(ngModel)]="form.relationshipType">
          <option [ngValue]="1">Madre</option><option [ngValue]="2">Padre</option>
          <option [ngValue]="3">Tutor legal</option><option [ngValue]="4">Familiar</option><option [ngValue]="5">Otro</option>
        </select>
        <textarea maxlength="500" name="medicalNotes" [(ngModel)]="form.medicalNotes" placeholder="Notas médicas"></textarea>
        <button [disabled]="busy()">Guardar</button>
        <button type="button" class="danger" (click)="remove()" [disabled]="busy()">Dar de baja</button>
      </form>
      <nav>
        <a [routerLink]="['/master/kids', k.id, 'rules']">Reglas</a>
        @if (k.isPrimaryGuardian) {
          <a [routerLink]="['/master/kids', k.id, 'devices']">Dispositivos</a>
          <a [routerLink]="['/master/kids', k.id, 'security']">Seguridad</a>
        } @else {
          <span title="Solo el tutor Master puede operar esta sección">Dispositivos y seguridad no disponibles</span>
        }
      </nav>
      @if (k.isPrimaryGuardian) {
        <section class="panel">
          <h2>Cuenta Kids</h2>
          @if (!k.hasKidAccount) {
            <input maxlength="50" [(ngModel)]="username" placeholder="Usuario">
            <input type="password" minlength="4" maxlength="12" autocomplete="new-password" [(ngModel)]="pin" placeholder="PIN">
            <button (click)="createAccount()">Crear cuenta</button>
          } @else {
            <button (click)="setLogin(false)">Deshabilitar login</button>
            <button (click)="setLogin(true)">Habilitar login</button>
            <input type="password" minlength="4" maxlength="12" autocomplete="new-password" [(ngModel)]="pin" placeholder="Nuevo PIN">
            <button (click)="changePin()">Cambiar PIN</button>
          }
        </section>
        <section class="panel">
          <h2>Administrador secundario</h2>
          <p>No existe endpoint de listado. Solo se ofrecen alta/baja por ID.</p>
          <input [(ngModel)]="secondaryUserId" placeholder="ID de usuario secundario">
          <button (click)="addSecondary()">Agregar</button>
          <button class="danger" (click)="removeSecondary()">Retirar</button>
        </section>
      }
    }
  </main>`,
  styles:[`.page{padding:24px;display:grid;gap:16px}.panel{padding:18px;border:1px solid #ddd;border-radius:14px;display:flex;gap:10px;flex-wrap:wrap}input,select,textarea{margin:0}.danger{background:#a00;color:white}nav{display:flex;gap:16px}.error{padding:12px;background:#fee;color:#900;border-radius:10px}`],
})
export class MasterKidDetailComponent implements OnInit,OnDestroy {
  private readonly api=inject(MasterKidsService);private readonly errors=inject(ApiErrorService);private readonly route=inject(ActivatedRoute);private readonly router=inject(Router);
  readonly kid=signal<ChildProfile|null>(null);readonly busy=signal(false);readonly error=signal('');
  readonly id=this.route.snapshot.paramMap.get('kidId')??''; form:ChildProfileRequest={firstName:'',lastName:'',birthDate:'',relationshipType:1,isPrimaryGuardian:false};
  username='';pin='';secondaryUserId='';
  ngOnInit():void{this.load();} ngOnDestroy():void{this.clearSecrets();}
  load():void{this.api.child(this.id).subscribe({next:r=>{try{const k=apiValue(r);this.kid.set(k);this.form={firstName:k.firstName,lastName:k.lastName,birthDate:k.birthDate.slice(0,10),relationshipType:k.relationshipType,documentType:k.documentType??undefined,documentNumber:k.documentNumber??undefined,isPrimaryGuardian:k.isPrimaryGuardian};}catch(e){this.error.set(String(e));}},error:e=>this.fail(e,false)});}
  save():void{this.run(this.api.updateChild(this.id,this.form),()=>this.load());}
  remove():void{if(confirm('¿Dar de baja este menor?'))this.run(this.api.deleteChild(this.id),()=>void this.router.navigate(['/master/kids']));}
  createAccount():void{if(this.pin.length<4)return;const body={username:this.username,pin:this.pin,loginMethod:'PIN'};this.run(this.api.createAccount(this.id,body),()=>{this.clearSecrets();this.load();});}
  changePin():void{if(this.pin.length<4)return;this.run(this.api.updatePin(this.id,this.pin),()=>this.clearSecrets());}
  setLogin(enabled:boolean):void{this.run(this.api.setAccountStatus(this.id,enabled));}
  addSecondary():void{if(this.secondaryUserId)this.run(this.api.addSecondaryAdmin(this.id,this.secondaryUserId),()=>this.secondaryUserId='');}
  removeSecondary():void{if(this.secondaryUserId&&confirm('¿Retirar este administrador secundario?'))this.run(this.api.removeSecondaryAdmin(this.id,this.secondaryUserId),()=>this.secondaryUserId='');}
  private run(obs:ReturnType<MasterKidsService['deleteChild']>,done:()=>void=()=>this.load()):void{this.busy.set(true);this.error.set('');obs.pipe(finalize(()=>this.busy.set(false))).subscribe({next:()=>done(),error:e=>this.fail(e)});}
  private clearSecrets():void{this.pin='';this.username='';}
  private fail(e:unknown,reloadOnConflict=true):void{const fallback=this.errors.getErrorMessage(e);this.error.set(contextualKidsError(e,'actualizar el menor',fallback));if(reloadOnConflict&&isKidsConflict(e))this.load();}
}
