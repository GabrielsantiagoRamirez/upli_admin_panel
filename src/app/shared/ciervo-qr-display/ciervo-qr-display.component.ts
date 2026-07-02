import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges, SimpleChanges, signal } from '@angular/core';
import QRCode from 'qrcode';

@Component({
  selector: 'app-ciervo-qr-display',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './ciervo-qr-display.component.html',
  styleUrl: './ciervo-qr-display.component.scss',
})
export class CiervoQrDisplayComponent implements OnChanges {
  @Input({ required: true }) payload = '';
  @Input() size = 240;
  @Input() alt = 'Codigo QR CIERVO';

  dataUrl = signal('');
  error = signal('');

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['payload'] || changes['size']) {
      void this.render();
    }
  }

  async copyPayload(): Promise<void> {
    const value = this.payload.trim();
    if (!value || typeof navigator === 'undefined' || !navigator.clipboard) return;
    await navigator.clipboard.writeText(value);
  }

  private async render(): Promise<void> {
    const value = this.payload.trim();
    this.error.set('');
    this.dataUrl.set('');
    if (!value) return;
    try {
      const url = await QRCode.toDataURL(value, {
        width: this.size,
        margin: 1,
        color: { dark: '#111111', light: '#ffffff' },
      });
      this.dataUrl.set(url);
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'No se pudo generar el QR.');
    }
  }
}
