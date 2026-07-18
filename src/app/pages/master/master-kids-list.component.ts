import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { MasterKidsService } from '../../core/admin-api/master-kids.service';
import { ChildProfile, ChildProfileRequest } from '../../core/admin-api/master-kids.models';
import { apiValue } from '../../core/admin-api/master-kids.util';
import { ApiErrorService } from '../../core/admin-api/api-error.service';

@Component({
  selector: 'app-master-kids-list', standalone: true, imports: [CommonModule, FormsModule, RouterLink],
  template: `
  <main class="page"><header><p>FAMILIA</p><h1>Menores</h1><p>“Master” identifica al tutor primario; las acciones finales siempre las autoriza el backend.</p></header>
  <section class="panel"><h2>Crear menor</h2><form (ngSubmit)="create()" #f="ngForm">
    <input required maxlength="50" name="firstName" [(ngModel)]="draft.firstName" placeholder="Nombres">
    <input required maxlength="50" name="lastName" [(ngModel)]="draft.lastName" placeholder="Apellidos">
    <input required type="date" name="birthDate" [(ngModel)]="draft.birthDate">
    <select name="relationshipType" [(ngModel)]="draft.relationshipType"><option [ngValue]="1">Madre</option><option [ngValue]="2">Padre</option><option [ngValue]="3">Tutor legal</option><option [ngValue]="4">Familiar</option><option [ngValue]="5">Otro</option></select>
    <button [disabled]="f.invalid || saving()">Crear</button>
  </form></section>
  @if (error()) { <div class="error">{{ error() }}</div> }
  <section class="panel">@if(loading()){<p>Cargando…</p>}@else if(!kids().length){<p>No hay menores vinculados.</p>}@else{
    <div class="table"><table><thead><tr><th>Menor</th><th>Edad</th><th>Kids Public ID</th><th>Cuenta</th><th>Rol</th><th></th></tr></thead>
    <tbody>@for(kid of kids();track kid.id){<tr><td>{{kid.firstName}} {{kid.lastName}}</td><td>{{kid.age}}</td><td>{{kid.kidsPublicId || '—'}}</td>
    <td>{{kid.hasKidAccount ? kid.kidUsername || 'Activa' : 'Sin cuenta'}}</td><td><span class="role">{{kid.isPrimaryGuardian ? 'Master' : 'Administrador secundario'}}</span></td>
    <td><a [routerLink]="['/master/kids',kid.id]">Detalle</a></td></tr>}</tbody></table></div>}</section></main>`,
  styles: [`.page{padding:24px;display:grid;gap:16px}.panel{border:1px solid #ddd;border-radius:14px;padding:18px}form{display:flex;flex-wrap:wrap;gap:10px}input,select{margin:0;width:auto}.table{overflow:auto}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:12px;border-bottom:1px solid #ddd}.role{padding:5px 9px;border-radius:99px;background:#eef}.error{padding:12px;background:#fee;color:#900;border-radius:10px}`],
})
export class MasterKidsListComponent implements OnInit {
  private readonly api = inject(MasterKidsService); private readonly errors = inject(ApiErrorService);
  readonly kids = signal<ChildProfile[]>([]); readonly loading = signal(false); readonly saving = signal(false); readonly error = signal('');
  draft: ChildProfileRequest = { firstName: '', lastName: '', birthDate: '', relationshipType: 1, isPrimaryGuardian: true };
  ngOnInit(): void { this.load(); }
  load(): void { this.loading.set(true); this.api.children().pipe(finalize(()=>this.loading.set(false))).subscribe({next:r=>{try{this.kids.set(apiValue(r));}catch(e){this.error.set(String(e));}},error:e=>this.error.set(this.errors.getErrorMessage(e))});}
  create(): void { this.saving.set(true); this.error.set(''); this.api.createChild(this.draft).pipe(finalize(()=>this.saving.set(false))).subscribe({next:()=>{this.draft={firstName:'',lastName:'',birthDate:'',relationshipType:1,isPrimaryGuardian:true};this.load();},error:e=>this.error.set(this.errors.getErrorMessage(e))});}
}
