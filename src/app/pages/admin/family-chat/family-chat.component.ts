import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { FamilyConversation, FamilyMessage } from '../../../core/admin-api/family-chat.models';
import { FamilyChatService } from '../../../core/admin-api/family-chat.service';
import { AlertService } from '../../../services/alert.service';

@Component({selector:'app-family-chat',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./family-chat.component.html',styleUrl:'./family-chat.component.scss'})
export class FamilyChatComponent implements OnInit {
  #service=inject(FamilyChatService); #errors=inject(ApiErrorService); #alerts=inject(AlertService);
  conversations=signal<FamilyConversation[]>([]); messages=signal<FamilyMessage[]>([]); loading=signal(false); error=signal('');
  selected?:FamilyConversation; draft=''; form={childId:null as number|null,participantUserId:null as number|null,title:''};
  ngOnInit(){this.load();}
  load(){this.loading.set(true);this.#service.list().subscribe({next:r=>{this.loading.set(false);this.conversations.set(this.array(r));},error:e=>this.fail(e)});}
  create(){if(!this.form.childId||!this.form.participantUserId){this.#alerts.displayError('Selecciona un menor y un tutor participante.');return;}if(this.form.childId===this.form.participantUserId){this.#alerts.displayError('El menor no puede ser participante directo.');return;}this.loading.set(true);this.#service.create({childId:this.form.childId,participantUserId:this.form.participantUserId,title:this.form.title||undefined}).subscribe({next:r=>{this.loading.set(false);if(r.status===false)return this.#alerts.displayError(r.msg??'No se pudo crear.');this.#alerts.displaySuccess(r.msg??'Conversacion creada.');this.form={childId:null,participantUserId:null,title:''};this.load();},error:e=>this.fail(e)});}
  open(item:FamilyConversation){this.selected=item;this.loading.set(true);this.#service.messages(item.id).subscribe({next:r=>{this.loading.set(false);this.messages.set(this.array(r));this.#service.read(item.id).subscribe();},error:e=>this.fail(e)});}
  send(){const text=this.draft.trim();if(!this.selected||!text)return;this.#service.send(this.selected.id,text).subscribe({next:r=>{if(r.status===false)return this.#alerts.displayError(r.msg??'No se pudo enviar.');this.draft='';this.open(this.selected!);},error:e=>this.fail(e)});}
  private array<T>(r:ApiResponse<T[]>):T[]{const value=r.value??r.data;return Array.isArray(value)?value:[];}
  private fail(e:unknown){this.loading.set(false);const msg=this.#errors.getErrorMessage(e);this.error.set(msg);this.#alerts.displayError(msg);}
}
