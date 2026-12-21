import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { ModuleRecord } from '../../core/admin-api/non-financial-modules.service';
import { extractQrPayloadFromRecord } from '../../core/admin-api/admin-qr.util';
import { CiervoQrDisplayComponent } from '../ciervo-qr-display/ciervo-qr-display.component';

@Component({
  selector: 'app-ciervo-qr-result-card',
  standalone: true,
  imports: [CommonModule, CiervoQrDisplayComponent],
  templateUrl: './ciervo-qr-result-card.component.html',
  styleUrl: './ciervo-qr-result-card.component.scss',
})
export class CiervoQrResultCardComponent {
  @Input({ required: true }) record!: ModuleRecord | Record<string, unknown> | null;
  @Input() title = 'QR generado';
  @Input() size = 220;

  payload(): string {
    return extractQrPayloadFromRecord(this.record as ModuleRecord);
  }

  hasQr(): boolean {
    return !!this.payload();
  }

  meta(label: string, ...keys: string[]): string {
    const data = this.record as ModuleRecord | null;
    if (!data) return '-';
    const value = keys.map(key => data[key]).find(entry => entry !== undefined && entry !== null && entry !== '');
    if (value === undefined || value === null || value === '') return '-';
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
  }
}
