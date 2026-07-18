import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiErrorService } from '../../core/admin-api/api-error.service';
import { KidAuditItem } from '../../core/admin-api/master-kids.models';
import { MasterKidsService } from '../../core/admin-api/master-kids.service';
import { apiValue, csvFilename, downloadBlob } from '../../core/admin-api/master-kids.util';

@Component({selector:'app-master-kids-audit',standalone:true,imports:[CommonModule,FormsModule],template:`
<main class="page"><h1>Auditoría familiar</h1><p>Solo incluye menores donde el actor es tutor primario activo.</p>
<section class="filters"><input type="number" min="1" [(ngModel)]="kidId" placeholder="Kid ID (opcional)"><select [(ngModel)]="pageSize"><option [ngValue]="25">25</option><option [ngValue]="50">50</option><option [ngValue]="100">100</option><option [ngValue]="200">200</option></select><button (click)="load(1)">Filtrar</button><button (click)="exportCsv()">Exportar CSV</button></section>
@if(error()){<div class="error">{{error()}}</div>}@if(!items().length){<p>Sin eventos.</p>}@else{<div class="table"><table><thead><tr><th>ID</th><th>Menor</th><th>Acción</th><th>Recurso</th><th>Fecha</th></tr></thead><tbody>@for(a of items();track a.id){<tr><td>{{a.id}}</td><td>{{a.kidId}}</td><td>{{a.action}}</td><td>{{a.resourceType}} {{a.resourceId||''}}</td><td>{{a.createdAt|date:'medium'}}</td></tr>}</tbody></table></div>}
<footer><button [disabled]="page()<=1" (click)="load(page()-1)">Anterior</button><span>Página {{page()}} de {{totalPages()}}</span><button [disabled]="page()>=totalPages()" (click)="load(page()+1)">Siguiente</button></footer></main>`,
styles:[`.page{padding:24px;display:grid;gap:16px}.filters,footer{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.table{overflow:auto}table{width:100%;border-collapse:collapse}th,td{padding:10px;border-bottom:1px solid #ddd;text-align:left}.error{background:#fee;color:#900;padding:12px}`]})
export class MasterKidsAuditComponent implements OnInit {
 private readonly api=inject(MasterKidsService);private readonly errors=inject(ApiErrorService);readonly items=signal<KidAuditItem[]>([]);readonly page=signal(1);readonly totalPages=signal(1);readonly error=signal('');
 kidId:number|null=null;pageSize=50;ngOnInit():void{this.load();}
 load(page=1):void{this.api.audit(this.kidId??'',page,this.pageSize).subscribe({next:r=>{try{const p=apiValue(r);this.items.set(p.items);this.page.set(p.page);this.totalPages.set(Math.max(1,p.totalPages));}catch(e){this.error.set(String(e));}},error:e=>this.fail(e)});}
 exportCsv():void{this.api.exportAudit(this.kidId??'').subscribe({next:r=>{if(r.body)downloadBlob(r.body,csvFilename(r));},error:e=>this.fail(e)});}
 private fail(e:unknown):void{this.error.set(this.errors.getErrorMessage(e));}
}
