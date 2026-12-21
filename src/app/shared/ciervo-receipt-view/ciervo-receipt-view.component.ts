import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { formatAdminMoney } from '../../core/admin-api/content-status.util';
import { formatBusinessEntity, formatUserEntity } from '../../core/admin-api/admin-entity-display.util';

export type CiervoReceiptData = Record<string, unknown>;

@Component({
  selector: 'app-ciervo-receipt-view',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './ciervo-receipt-view.component.html',
  styleUrl: './ciervo-receipt-view.component.scss',
})
export class CiervoReceiptViewComponent {
  @Input({ required: true }) receipt!: CiervoReceiptData;

  readonly logoSrc = 'assets/logo.png';

  get userLine() {
    return formatUserEntity(this.receiptRecord(), ['userId']);
  }

  get businessLine() {
    return formatBusinessEntity(this.receiptRecord());
  }

  get amountLabel() {
    const row = this.receiptRecord();
    return formatAdminMoney(row['amount'], String(row['currency'] ?? 'COP'));
  }

  get receiptNumber() {
    const row = this.receiptRecord();
    return String(row['receiptNumber'] ?? row['id'] ?? '-');
  }

  get referenceLabel() {
    const row = this.receiptRecord();
    return String(row['reference'] ?? row['externalReference'] ?? row['paymentIntentId'] ?? row['description'] ?? '-');
  }

  get dateLabel() {
    return this.formatPart('date');
  }

  get timeLabel() {
    return this.formatPart('time');
  }

  get userToken() {
    const row = this.receiptRecord();
    const nested = row['user'];
    const userRecord = nested && typeof nested === 'object' ? (nested as Record<string, unknown>) : row;
    return (
      String(userRecord['ciervoId'] ?? userRecord['ciervoCode'] ?? '') ||
      this.userLine.subtitle.replace('ID Ciervo ', '') ||
      String(row['userId'] ?? '-')
    );
  }

  get description() {
    return String(this.receiptRecord()['description'] ?? '');
  }

  private receiptRecord(): Record<string, unknown> {
    return (this.receipt ?? {}) as Record<string, unknown>;
  }

  private formatPart(part: 'date' | 'time'): string {
    const raw = this.receiptRecord()['createdAt'] ?? this.receiptRecord()['paidAt'];
    if (!raw) return '-';
    const date = new Date(String(raw));
    if (Number.isNaN(date.getTime())) return String(raw);
    if (part === 'date') {
      return date.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' });
    }
    return date.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
  }
}
