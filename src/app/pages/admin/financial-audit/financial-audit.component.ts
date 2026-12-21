import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminFinancialService } from '../../../core/admin-api/admin-financial.service';
import {
  FINANCIAL_EVENT_TYPES,
  FinancialAuditFilters,
  FinancialAuditLog,
} from '../../../core/admin-api/admin-financial.models';
import { extractChatConversationId, extractPaymentIntentId, extractPaymentReceiptId } from '../../../core/admin-api/chat-audit.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { formatUserEntity, formatBusinessEntity } from '../../../core/admin-api/admin-entity-display.util';
import { AdminEntitySearchComponent, EntitySearchSelection } from '../../../shared/admin-entity-search/admin-entity-search.component';

type AuditPreset = 'all' | 'gifts' | 'pay_for_me' | 'wallet' | 'delivery' | 'approvals' | 'qr' | 'nfc_kids' | 'vakupli' | 'vakupli_paid' | 'chat_business' | 'chat_p2p' | 'recharge_ciervo' | 'chat_pay_for_me_audit';

@Component({
  selector: 'app-financial-audit',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, AdminEntitySearchComponent],
  templateUrl: './financial-audit.component.html',
  styleUrl: './financial-audit.component.scss',
})
export class FinancialAuditComponent implements OnInit {
  #api = inject(AdminFinancialService);
  #errors = inject(ApiErrorService);

  loading = signal(false);
  error = signal('');
  logs = signal<FinancialAuditLog[]>([]);
  selected = signal<FinancialAuditLog | null>(null);
  totalPages = signal(1);
  preset = signal<AuditPreset>('all');
  eventTypes = FINANCIAL_EVENT_TYPES;
  chatConversationId = extractChatConversationId;
  paymentIntentLink = extractPaymentIntentId;
  paymentReceiptLink = extractPaymentReceiptId;

  filters: FinancialAuditFilters = {
    page: 1,
    pageSize: 20,
    eventType: '',
    userId: '',
    businessId: '',
    paymentIntentId: '',
    reference: '',
    fromDate: '',
    toDate: '',
  };

  ngOnInit(): void {
    this.load();
  }

  setPreset(preset: AuditPreset): void {
    this.preset.set(preset);
    this.filters.page = 1;
    this.filters.eventType = this.presetEventType(preset);
    this.load();
  }

  load(page = this.filters.page): void {
    this.filters.page = page;
    this.loading.set(true);
    this.error.set('');
    this.#api.getFinancialAuditLogs(this.filters).subscribe({
      next: response => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.error.set(response.msg ?? response.message ?? 'No se pudo cargar la auditoría financiera.');
          this.logs.set([]);
          return;
        }
        this.logs.set(this.extractItems(response));
        this.totalPages.set(this.extractTotalPages(response));
      },
      error: err => {
        this.loading.set(false);
        this.error.set(this.#errors.getErrorMessage(err));
      },
    });
  }

  openDetail(log: FinancialAuditLog): void {
    this.selected.set(log);
  }

  closeDetail(): void {
    this.selected.set(null);
  }

  metadataText(log: FinancialAuditLog): string {
    const raw = log.metadataJson;
    if (!raw) return '-';
    if (typeof raw === 'string') {
      try {
        return JSON.stringify(JSON.parse(raw), null, 2);
      } catch {
        return raw;
      }
    }
    return JSON.stringify(raw, null, 2);
  }

  field(log: FinancialAuditLog, ...keys: string[]): unknown {
    for (const key of keys) {
      const value = log[key];
      if (value !== undefined && value !== null && value !== '') return value;
    }
    return '-';
  }

  userDisplay(log: FinancialAuditLog, ...idKeys: string[]) {
    return formatUserEntity(log as Record<string, unknown>, idKeys);
  }

  actorDisplay(log: FinancialAuditLog) {
    return formatUserEntity(log as Record<string, unknown>, ['actorUserId', 'sourceUserId']);
  }

  sourceDisplay(log: FinancialAuditLog) {
    return formatUserEntity(log as Record<string, unknown>, ['sourceUserId', 'actorUserId']);
  }

  targetDisplay(log: FinancialAuditLog) {
    return formatUserEntity(log as Record<string, unknown>, ['targetUserId']);
  }

  businessDisplay(log: FinancialAuditLog) {
    return formatBusinessEntity(log as Record<string, unknown>);
  }

  onUserPicked(selection: EntitySearchSelection): void {
    this.filters.userId = selection.id ?? '';
  }

  onBusinessPicked(selection: EntitySearchSelection): void {
    this.filters.businessId = selection.id ?? '';
  }

  private presetEventType(preset: AuditPreset): string {
    switch (preset) {
      case 'gifts':
        return 'chat_gift_sent';
      case 'pay_for_me':
        return 'pay_for_me';
      case 'wallet':
        return 'wallet_recharge_succeeded';
      case 'delivery':
        return 'delivery_payment';
      case 'approvals':
        return 'payment_approval_created';
      case 'qr':
        return 'qr_payment';
      case 'nfc_kids':
        return 'kids_nfc';
      case 'vakupli':
        return 'vakupli_settlement';
      case 'vakupli_paid':
        return 'vakupli_contribution_paid';
      case 'chat_business':
        return 'chat_pay_business';
      case 'chat_p2p':
        return 'chat_pay_p2p';
      case 'recharge_ciervo':
        return 'wallet_recharge_by_ciervo_id';
      case 'chat_pay_for_me_audit':
        return 'payment_request_pay_for_me';
      default:
        return '';
    }
  }

  private extractItems(response: ApiResponse<unknown>): FinancialAuditLog[] {
    const data = response.value ?? response.data;
    if (Array.isArray(data)) return data as FinancialAuditLog[];
    if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown[] }).items)) {
      return (data as { items: FinancialAuditLog[] }).items;
    }
    return [];
  }

  private extractTotalPages(response: ApiResponse<unknown>): number {
    const data = response.value ?? response.data;
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      const pages = Number((data as { totalPages?: number }).totalPages ?? 1);
      return pages > 0 ? pages : 1;
    }
    return 1;
  }
}
