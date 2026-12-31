import { CommonModule } from '@angular/common';
import { Component, ElementRef, EventEmitter, inject, Input, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { ApiErrorService } from '../../core/admin-api/api-error.service';
import { MediaItem, MediaTarget } from '../../core/admin-api/media.models';
import { MediaService } from '../../core/admin-api/media.service';
import { AlertService } from '../../services/alert.service';

@Component({
  selector: 'app-media-uploader', standalone: true, imports: [CommonModule, FormsModule],
  template: `
    <section
      class="media-box"
      [class.is-disabled]="disabled || busy"
      role="button"
      tabindex="0"
      (click)="openPicker($event)"
      (keydown.enter)="openPicker($event)"
      (keydown.space)="openPicker($event)"
    >
      <strong>{{ label }}</strong>
      <label class="file-pick">
        <span>{{ file?.name || (isVideoTarget ? 'Seleccionar video' : 'Seleccionar imagen') }}</span>
        <input #fileInput type="file" [attr.accept]="acceptAttr" (change)="select($event)" [disabled]="disabled || busy" />
      </label>
      <small>{{ helpText }}</small>
      @if (file && !entityId) { <small class="warn">Guarda primero el registro para habilitar la subida.</small> }
      @if (previewUrl && !isVideoTarget) { <img [src]="previewUrl" alt="Vista previa" class="preview" /> }
      @if (previewUrl && isVideoTarget) { <video [src]="previewUrl" class="preview" controls></video> }
      <div class="actions">
        <button type="button" (click)="upload()" [disabled]="!file || !entityId || disabled || busy">{{ busy ? 'Subiendo...' : (isVideoTarget ? 'Subir video' : 'Subir imagen') }}</button>
        @if (media?.id) {
          @if (allowPrimary) { <button type="button" class="ghost-btn" (click)="primary()" [disabled]="busy">Hacer principal</button> }
          @if (allowOrder) { <input type="number" min="0" [(ngModel)]="order" aria-label="Orden" /><button type="button" class="ghost-btn" (click)="saveOrder()">Ordenar</button> }
          <button type="button" class="danger-btn" (click)="remove()" [disabled]="busy">Eliminar</button>
        }
      </div>
    </section>`,
  styles: [`.media-box{display:grid;gap:.65rem;padding:1rem;border:1px dashed rgba(145, 77, 255,.45);border-radius:10px;background:rgba(0,0,0,.16);cursor:pointer;transition:border-color .16s ease,background .16s ease,box-shadow .16s ease}.media-box:hover,.media-box:focus-visible{border-color:rgba(145, 77, 255,.9);background:rgba(145, 77, 255,.07);box-shadow:0 0 0 3px rgba(145, 77, 255,.12);outline:0}.media-box.is-disabled{cursor:not-allowed;opacity:.72}.file-pick{display:flex;align-items:center;justify-content:center;min-height:42px;border:1px solid rgba(145, 77, 255,.45);border-radius:8px;background:#0d0d0c;color:#914dff;font-weight:800;cursor:inherit}.file-pick input{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}.preview{width:min(100%,360px);height:180px;object-fit:cover;border-radius:10px}.actions{display:flex;gap:.5rem;flex-wrap:wrap;align-items:center}.actions input{width:80px}.actions,.actions *{cursor:auto}.warn{color:#914dff}`]
})
export class MediaUploaderComponent implements OnChanges, OnDestroy {
  @Input() label = 'Imagen'; @Input() target!: MediaTarget; @Input() entityId?: number | string;
  @Input() media?: MediaItem | null; @Input() disabled = false; @Input() allowPrimary = false; @Input() allowOrder = false;
  @Output() mediaChange = new EventEmitter<MediaItem | null>();
  @ViewChild('fileInput') fileInput?: ElementRef<HTMLInputElement>;
  #media = inject(MediaService); #errors = inject(ApiErrorService); #alerts = inject(AlertService);
  file?: File; previewUrl = ''; busy = false; order = 0;
  get isVideoTarget(): boolean { return this.target === 'business-promo-video'; }
  get acceptAttr(): string {
    return this.isVideoTarget ? 'video/mp4,video/webm,video/quicktime' : 'image/jpeg,image/png,image/webp';
  }
  get helpText(): string {
    return this.isVideoTarget
      ? 'MP4, WEBM o MOV. Maximo 50 MB.'
      : 'JPG, JPEG, PNG o WEBP. Maximo 5 MB.';
  }

  ngOnChanges(changes: SimpleChanges) { if (!this.file && changes['media']) this.loadPrivatePreview(); this.order = this.media?.sortOrder ?? this.media?.order ?? 0; }
  ngOnDestroy(): void { this.revokePreview(); }
  openPicker(event: Event) {
    const target = event.target as HTMLElement;
    if (this.disabled || this.busy || target.closest('button,input,a')) return;
    event.preventDefault();
    this.fileInput?.nativeElement.click();
  }
  select(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (this.isVideoTarget) {
      const okType = ['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type) || /\.(mp4|webm|mov)$/i.test(file.name);
      if (!okType || file.size > 50 * 1024 * 1024) {
        this.#alerts.displayError('Selecciona un video MP4/WEBM/MOV de maximo 50 MB.');
        (event.target as HTMLInputElement).value = '';
        return;
      }
    } else if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      this.#alerts.displayError('Selecciona una imagen JPG, JPEG, PNG o WEBP de maximo 5 MB.'); (event.target as HTMLInputElement).value = ''; return;
    }
    this.file = file; this.revokePreview(); this.previewUrl = URL.createObjectURL(file);
  }
  upload() {
    if (!this.file || this.entityId === undefined) return; this.busy = true;
    this.#media.uploadForTarget(this.target, this.entityId, this.file).pipe(finalize(() => this.busy = false)).subscribe({
      next: r => { if (r.status === false) return this.#alerts.displayError(r.msg ?? r.message ?? 'No se pudo subir el archivo.'); const item = (r.value ?? r.data) as MediaItem; const wasFirstProductImage = (this.target === 'product' || this.target === 'product-gallery') && !this.media?.id; this.media = item; this.file = undefined; this.loadPrivatePreview(); this.mediaChange.emit(item); if (wasFirstProductImage && item.id && !item.isPrimary) this.#media.setPrimary(item.id).subscribe({ next: primary => { this.media = (primary.value ?? {...item,isPrimary:true}) as MediaItem; this.mediaChange.emit(this.media); }, error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)) }); this.#alerts.displaySuccess(r.msg ?? 'Archivo subido correctamente.'); },
      error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)) });
  }
  remove() {
    if (!this.media?.id || !confirm('Eliminar este archivo.')) return;
    this.busy = true;
    const request$ = this.entityId && String(this.target).startsWith('business-')
      ? this.#media.deleteBusinessMedia(this.entityId, this.media.id)
      : this.#media.delete(this.media.id);
    request$.pipe(finalize(() => this.busy=false)).subscribe({
      next:r=>{if(r.status===false)return this.#alerts.displayError(r.msg??'No se pudo eliminar.');this.media=null;this.revokePreview();this.mediaChange.emit(null);this.#alerts.displaySuccess(r.msg??'Archivo eliminado.');},
      error:e=>this.#alerts.displayError(this.#errors.getErrorMessage(e)),
    });
  }
  primary() { if (!this.media?.id) return; this.#media.setPrimary(this.media.id).subscribe({next:r=>{if(r.status===false)return this.#alerts.displayError(r.msg??'No se pudo actualizar.');this.mediaChange.emit((r.value??this.media) as MediaItem);this.#alerts.displaySuccess(r.msg??'Imagen principal actualizada.');},error:e=>this.#alerts.displayError(this.#errors.getErrorMessage(e))}); }
  saveOrder() { if (!this.media?.id) return; this.#media.setOrder(this.media.id, Number(this.order)).subscribe({next:r=>{if(r.status===false)return this.#alerts.displayError(r.msg??'No se pudo ordenar.');this.mediaChange.emit((r.value??{...this.media,order:this.order}) as MediaItem);this.#alerts.displaySuccess(r.msg??'Orden actualizado.');},error:e=>this.#alerts.displayError(this.#errors.getErrorMessage(e))}); }
  private loadPrivatePreview(): void {
    this.revokePreview();
    if (!this.media?.id) return;
    this.#media.objectUrl(this.media.id).subscribe({ next: url => this.previewUrl = url, error: e => this.#alerts.displayError(this.#errors.getErrorMessage(e)) });
  }
  private revokePreview(): void { if (this.previewUrl.startsWith('blob:')) URL.revokeObjectURL(this.previewUrl); this.previewUrl = ''; }
}
