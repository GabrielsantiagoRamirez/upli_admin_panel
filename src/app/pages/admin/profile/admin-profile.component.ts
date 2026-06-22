import { Component } from '@angular/core';
import { MediaUploaderComponent } from '../../../shared/media-uploader/media-uploader.component';
import { MediaItem } from '../../../core/admin-api/media.models';
@Component({selector:'app-admin-profile',standalone:true,imports:[MediaUploaderComponent],template:`<section class="module-page"><header class="admin-card"><p class="module-kicker">PERFIL</p><h1>Mi perfil</h1><p>Administra la foto de tu cuenta administrativa.</p></header><section class="admin-card"><app-media-uploader label="Foto de perfil" target="user-photo" entityId="me" [media]="photo" (mediaChange)="photo=$event" /></section></section>`})
export class AdminProfileComponent { photo:MediaItem|null=null; }
