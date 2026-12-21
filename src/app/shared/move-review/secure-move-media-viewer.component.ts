import { Component, DestroyRef, effect, inject, input, OnDestroy, signal, untracked } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { catchError, map, of, switchMap } from 'rxjs';
import {
  isAllowedMoveMediaMime,
  normalizeMoveMediaMime,
  SecureMoveMediaService,
} from '../../core/admin-api/secure-move-media.service';
import type { SecureMoveMediaBlob } from '../../core/admin-api/secure-move-media.models';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

type ViewerState = 'contract-unavailable' | 'error' | 'idle' | 'loading' | 'ready';

@Component({
  selector: 'app-secure-move-media-viewer',
  standalone: true,
  template: `
    <section class="viewer" aria-label="Vista segura del archivo">
      @if (!validMediaAssetId()) {
        <p class="notice">Vista no disponible por contrato actual</p>
      } @else if (state() === 'idle') {
        <button type="button" (click)="load()">Cargar vista segura</button>
        <p class="hint">El archivo se consulta únicamente al solicitar la vista.</p>
      } @else if (state() === 'loading') {
        <p role="status">Cargando vista segura…</p>
      } @else if (state() === 'error') {
        <p class="error" role="alert">{{ errorMessage() }}</p>
        <button type="button" (click)="load()">Reintentar</button>
      } @else if (state() === 'ready') {
        @if (kind() === 'image') {
          <img [src]="objectUrl()" alt="Documento MOVE para revisión manual">
        } @else {
          <iframe title="Documento PDF MOVE" [src]="safePdfUrl()" sandbox=""></iframe>
        }
        <button type="button" (click)="close()">Cerrar vista</button>
      }
    </section>
  `,
  styles: [`
    .viewer { display:grid; gap:.7rem; padding:.9rem; border:1px solid #d1d5db; border-radius:.5rem; background:#f9fafb; }
    .notice,.hint { margin:0; color:#6b7280; }
    .error { margin:0; color:#b91c1c; }
    img,iframe { display:block; box-sizing:border-box; width:100%; max-height:38rem; border:0; object-fit:contain; background:#fff; }
    iframe { min-height:32rem; }
    button { justify-self:start; padding:.48rem .75rem; cursor:pointer; }
  `],
})
export class SecureMoveMediaViewerComponent implements OnDestroy {
  readonly #media = inject(SecureMoveMediaService);
  readonly #sanitizer = inject(DomSanitizer);
  readonly #destroyRef = inject(DestroyRef);
  #request = 0;

  readonly mediaAssetId = input<number | null | undefined>(null);
  readonly state = signal<ViewerState>('contract-unavailable');
  readonly kind = signal<'image' | 'pdf' | null>(null);
  readonly objectUrl = signal('');
  readonly safePdfUrl = signal<SafeResourceUrl | null>(null);
  readonly errorMessage = signal('');

  constructor() {
    effect(() => {
      const value = this.mediaAssetId();
      untracked(() => {
        this.#request++;
        this.revoke();
        this.errorMessage.set('');
        const valid = Number.isSafeInteger(value) && Number(value) > 0;
        this.state.set(valid ? 'idle' : 'contract-unavailable');
      });
    });
  }

  validMediaAssetId(): number | null {
    const value = this.mediaAssetId();
    return Number.isSafeInteger(value) && Number(value) > 0 ? Number(value) : null;
  }

  load(): void {
    const id = this.validMediaAssetId();
    if (!id) return;

    const request = ++this.#request;
    this.revoke();
    this.state.set('loading');
    this.#media.metadata(id).pipe(
      switchMap(response => {
        const metadataMime = normalizeMoveMediaMime(response.value?.contentType);
        return metadataMime.startsWith('image/')
          ? this.#media.thumbnail(id)
          : this.#media.download(id);
      }),
      map(media => ({ ok: true as const, media })),
      catchError(() => of({ ok: false as const })),
      takeUntilDestroyed(this.#destroyRef),
    ).subscribe(result => {
      if (request !== this.#request) return;
      if (!result.ok || !isAllowedMoveMediaMime(result.media.mime)) {
        this.state.set('error');
        this.errorMessage.set('El archivo no está disponible o su formato no es seguro para vista previa.');
        return;
      }
      this.present(result.media);
    });
  }

  close(): void {
    this.#request++;
    this.revoke();
    this.state.set(this.validMediaAssetId() ? 'idle' : 'contract-unavailable');
  }

  ngOnDestroy(): void {
    this.#request++;
    this.revoke();
  }

  private present(media: SecureMoveMediaBlob): void {
    const url = URL.createObjectURL(media.blob);
    this.objectUrl.set(url);
    if (media.mime === 'application/pdf') {
      this.kind.set('pdf');
      this.safePdfUrl.set(this.#sanitizer.bypassSecurityTrustResourceUrl(url));
    } else {
      this.kind.set('image');
    }
    this.state.set('ready');
  }

  private revoke(): void {
    const url = this.objectUrl();
    if (url) URL.revokeObjectURL(url);
    this.objectUrl.set('');
    this.safePdfUrl.set(null);
    this.kind.set(null);
  }
}
