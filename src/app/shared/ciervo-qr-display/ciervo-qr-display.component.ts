import { CommonModule } from '@angular/common';
import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import QRCode from 'qrcode';
import { AlertService } from '../../services/alert.service';

@Component({
  selector: 'app-ciervo-qr-display',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './ciervo-qr-display.component.html',
  styleUrl: './ciervo-qr-display.component.scss',
})
export class CiervoQrDisplayComponent implements OnChanges {
  #alerts = inject(AlertService);

  @Input({ required: true }) payload = '';
  @Input() size = 240;
  @Input() alt = 'Codigo QR CIERVO';
  /** Por defecto oculto: no mostrar el texto del codigo. */
  @Input() showPayload = false;
  @Input() showActions = true;
  @Input() shareTitle = 'QR CIERVO';
  @Input() shareText = 'Te comparto este codigo QR de CIERVO.';

  @Output() dataUrlChange = new EventEmitter<string>();

  dataUrl = signal('');
  error = signal('');
  rendering = signal(false);

  get displaySize(): number {
    return Math.max(160, Number(this.size) || 240);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['payload'] || changes['size']) {
      void this.render();
    }
  }

  async copyPayload(): Promise<void> {
    const value = this.payload.trim();
    if (!value) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        this.#alerts.displaySuccess('Enlace del QR copiado.');
        return;
      }
      this.#alerts.displayError('No se pudo copiar al portapapeles.');
    } catch {
      this.#alerts.displayError('No se pudo copiar al portapapeles.');
    }
  }

  downloadPng(): void {
    const url = this.dataUrl();
    if (!url) {
      this.#alerts.displayError('El QR aun no esta listo para descargar.');
      return;
    }
    const link = document.createElement('a');
    link.href = url;
    link.download = `${this.safeFileName(this.shareTitle)}.png`;
    link.click();
  }

  async shareNative(): Promise<void> {
    const url = this.dataUrl();
    const text = `${this.shareText}\n${this.payload.trim()}`.trim();
    if (!url) {
      this.#alerts.displayError('El QR aun no esta listo para compartir.');
      return;
    }
    try {
      const file = await this.dataUrlToFile(url, `${this.safeFileName(this.shareTitle)}.png`);
      const canShareFiles =
        typeof navigator !== 'undefined' &&
        !!navigator.share &&
        (!navigator.canShare || navigator.canShare({ files: [file] }));

      if (canShareFiles) {
        await navigator.share({
          title: this.shareTitle,
          text: this.shareText,
          files: [file],
        });
        return;
      }

      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: this.shareTitle, text });
        return;
      }

      this.downloadPng();
      this.#alerts.displaySuccess('Tu dispositivo no soporta compartir. Se descargo la imagen.');
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      this.#alerts.displayError('No se pudo compartir el QR.');
    }
  }

  shareWhatsApp(): void {
    const text = encodeURIComponent(`${this.shareText}\n${this.payload.trim()}`.trim());
    window.open(`https://wa.me/?text=${text}`, '_blank', 'noopener');
  }

  private async render(): Promise<void> {
    const value = this.payload.trim();
    this.error.set('');
    this.dataUrl.set('');
    this.dataUrlChange.emit('');
    if (!value) return;

    this.rendering.set(true);
    try {
      const url = await QRCode.toDataURL(value, {
        width: this.displaySize,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: { dark: '#111111', light: '#ffffff' },
      });
      this.dataUrl.set(url);
      this.dataUrlChange.emit(url);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'No se pudo generar el QR.';
      this.error.set(message);
      this.#alerts.displayError(message);
    } finally {
      this.rendering.set(false);
    }
  }

  private async dataUrlToFile(dataUrl: string, filename: string): Promise<File> {
    const response = await fetch(dataUrl);
    const blob = await response.blob();
    return new File([blob], filename, { type: 'image/png' });
  }

  private safeFileName(value: string): string {
    return String(value || 'ciervo-qr')
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'ciervo-qr';
  }
}
