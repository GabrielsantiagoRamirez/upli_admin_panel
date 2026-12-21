import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, distinctUntilChanged, map } from 'rxjs';
import { ApiErrorService } from '../../core/admin-api/api-error.service';
import { MasterMovieHistoryItem } from '../../core/admin-api/master-movie.models';
import { MasterMovieEventsService } from '../../core/admin-api/master-movie-events.service';
import { MasterMovieService } from '../../core/admin-api/master-movie.service';
import { apiValue } from '../../core/admin-api/master-kids.util';

@Component({selector:'app-master-movie-history',standalone:true,imports:[CommonModule,FormsModule],template:`
<main class="page"><h1>Historial Movie</h1><p>Historial personal del owner/payer. No es una vista administrativa global.</p>
<section class="filters"><input [(ngModel)]="reservationId" placeholder="Reservation ID"><select [(ngModel)]="pageSize"><option [ngValue]="10">10</option><option [ngValue]="20">20</option><option [ngValue]="50">50</option><option [ngValue]="100">100</option></select><button (click)="applyFilters()">Aplicar</button><button (click)="clearFilter()">Limpiar</button></section>
@if(error()){<div class="error">{{error()}}</div>}@if(reservationId&&!visibleItems().length){<p class="notice">La reserva {{reservationId}} no está en esta página. El backend no expone un endpoint de detalle; cambia de página o limpia el filtro.</p>}
<div class="table"><table><thead><tr><th>Reserva</th><th>Película</th><th>Cine</th><th>Función</th><th>Estado</th><th>Monto</th><th>QR emitido</th><th>Admisión</th></tr></thead><tbody>
@for(item of visibleItems();track item.reservation.id){<tr [class.focus]="String(item.reservation.id)===reservationId"><td>{{item.reservation.id}}</td><td>{{item.reservation.movieTitle||'—'}}</td><td>{{item.reservation.cinemaName||'—'}}</td><td>{{item.reservation.showtimeStartsAt|date:'medium'}}</td><td>{{item.reservation.status??'—'}}</td><td>{{item.reservation.totalAmount|currency:(item.reservation.currency||'COP')}}</td><td>{{item.admissionQrIssued?'Sí':'No'}}</td><td>{{item.admissionConsumed?'Consumida':'Pendiente'}}</td></tr>}</tbody></table></div>
<footer><button [disabled]="page<=1" (click)="go(page-1)">Anterior</button><span>Página {{page}} de {{totalPages()}}</span><button [disabled]="page>=totalPages()" (click)="go(page+1)">Siguiente</button></footer>
<section class="events"><h2>Eventos Movie</h2><p>{{realtime.connected()?'Conectado':'Reconectando'}} · cursor {{realtime.cursor()}}</p>@if(realtime.error()){<small>{{realtime.error()}}</small>}@for(event of realtime.events().slice(-10);track event.cursor){<p><b>{{event.type}}</b> · {{event.createdAt|date:'medium'}}</p>}</section>
</main>`,styles:[`.page{padding:24px;display:grid;gap:16px}.filters,footer{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.table{overflow:auto}table{width:100%;border-collapse:collapse}th,td{padding:10px;border-bottom:1px solid #ddd;text-align:left}.focus{background:#fff4cc}.events{padding:16px;border:1px solid #ddd;border-radius:14px}.error,.notice{padding:12px;background:#fee;color:#900}`]})
export class MasterMovieHistoryComponent implements OnInit,OnDestroy {
 private readonly api=inject(MasterMovieService);private readonly errors=inject(ApiErrorService);private readonly route=inject(ActivatedRoute);private readonly router=inject(Router);private query?:Subscription;
 readonly realtime=inject(MasterMovieEventsService);readonly items=signal<MasterMovieHistoryItem[]>([]);readonly error=signal('');readonly totalPages=signal(1);readonly String=String;
 page=1;pageSize=20;reservationId='';
 ngOnInit():void{this.query=this.route.queryParamMap.pipe(map(q=>`${q.get('page')??'1'}|${q.get('pageSize')??'20'}|${q.get('reservationId')??''}`),distinctUntilChanged()).subscribe(value=>{const [page,size,id]=value.split('|');this.page=Math.max(1,Number(page)||1);this.pageSize=Math.min(100,Math.max(1,Number(size)||20));this.reservationId=id;this.load();});this.realtime.start();}
 ngOnDestroy():void{this.query?.unsubscribe();this.realtime.stop();}
 visibleItems():MasterMovieHistoryItem[]{return this.reservationId?this.items().filter(x=>String(x.reservation.id)===this.reservationId):this.items();}
 load():void{this.api.history(this.page,this.pageSize).subscribe({next:r=>{try{const p=apiValue(r);this.items.set(p.items);this.totalPages.set(Math.max(1,p.totalPages));}catch(e){this.error.set(String(e));}},error:e=>this.error.set(this.errors.getErrorMessage(e))});}
 applyFilters():void{this.navigate(1);}clearFilter():void{this.reservationId='';this.navigate(1);}go(page:number):void{this.page=page;this.navigate(page);}
 private navigate(page:number):void{void this.router.navigate([], {relativeTo:this.route,queryParams:{page,pageSize:this.pageSize,reservationId:this.reservationId||null},replaceUrl:true});}
}
