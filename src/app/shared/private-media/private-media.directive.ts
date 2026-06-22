import { Directive, ElementRef, Input, OnChanges, OnDestroy, inject } from '@angular/core';
import { MediaService } from '../../core/admin-api/media.service';

@Directive({ selector: 'img[appPrivateMedia]', standalone: true })
export class PrivateMediaDirective implements OnChanges, OnDestroy {
  @Input('appPrivateMedia') mediaId?: number | string | null;
  @Input() mediaFallback = 'logo.png';
  #element = inject(ElementRef<HTMLImageElement>);
  #media = inject(MediaService);
  #objectUrl = '';
  #request = 0;

  ngOnChanges(): void {
    const request = ++this.#request; this.revoke();
    if (!this.mediaId) { this.#element.nativeElement.src = this.mediaFallback; return; }
    this.#media.objectUrl(this.mediaId).subscribe({
      next: url => { if (request !== this.#request) { URL.revokeObjectURL(url); return; } this.#objectUrl = url; this.#element.nativeElement.src = url; },
      error: () => { if (request === this.#request) this.#element.nativeElement.src = this.mediaFallback; },
    });
  }
  ngOnDestroy(): void { ++this.#request; this.revoke(); }
  private revoke(): void { if (this.#objectUrl) URL.revokeObjectURL(this.#objectUrl); this.#objectUrl = ''; }
}
