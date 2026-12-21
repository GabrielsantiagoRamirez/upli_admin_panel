import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminSecureShipmentService } from '../../../core/admin-api/admin-secure-shipment.service';
import {
  SecureShipmentAuditEvent,
  SecureShipmentDispute,
  SecureShipmentSummary,
} from '../../../core/admin-api/admin-secure-shipment.models';
import { formatAdminDate, formatAdminMoney } from '../../../core/admin-api/content-status.util';
import {
  extractPublicIdFromMetadata,
  SECURE_SHIPMENT_STATUS_OPTIONS,
  secureShipmentDisputeLabel,
  secureShipmentStatusClass,
  secureShipmentStatusLabel,
} from '../../../core/admin-api/secure-shipment-status.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { SecureShipmentBadgeService } from '../../../core/admin-api/secure-shipment-badge.service';

type Tab = 'list' | 'disputes' | 'audit';

@Component({
  selector: 'app-secure-shipments-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './secure-shipments-admin.component.html',
  styleUrl: './secure-shipments-admin.component.scss',
})
export class SecureShipmentsAdminComponent implements OnInit {
  #api = inject(AdminSecureShipmentService);
  #errors = inject(ApiErrorService);
  #router = inject(Router);
  #route = inject(ActivatedRoute);
  #badges = inject(SecureShipmentBadgeService);

  readonly statusOptions = SECURE_SHIPMENT_STATUS_OPTIONS;
  readonly statusLabel = secureShipmentStatusLabel;
  readonly statusClass = secureShipmentStatusClass;
  readonly disputeLabel = secureShipmentDisputeLabel;
  readonly formatDate = formatAdminDate;
  readonly formatMoney = formatAdminMoney;
  readonly extractPublicId = extractPublicIdFromMetadata;

  tab = signal<Tab>('list');
  loading = signal(false);
  error = signal('');
  shipments = signal<SecureShipmentSummary[]>([]);
  disputes = signal<SecureShipmentDispute[]>([]);
  auditEvents = signal<SecureShipmentAuditEvent[]>([]);

  listFilters = { take: 100, status: '', businessId: '' };
  auditTake = 100;

  ngOnInit(): void {
    const path = this.#route.snapshot.routeConfig?.path ?? '';
    if (path.includes('disputes')) this.tab.set('disputes');
    else if (path.includes('audit')) this.tab.set('audit');
    this.load();
  }

  setTab(tab: Tab): void {
    this.tab.set(tab);
    const route = tab === 'list' ? '/admin/secure-shipments'
      : tab === 'disputes' ? '/admin/secure-shipments/disputes'
      : '/admin/secure-shipments/audit';
    if (this.#router.url !== route) this.#router.navigateByUrl(route);
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    const tab = this.tab();
    if (tab === 'list') {
      this.#api.list({
        take: this.listFilters.take,
        status: this.listFilters.status || undefined,
        businessId: this.listFilters.businessId || undefined,
      }).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.handleList(response),
        error: err => this.handleError(err),
      });
      return;
    }
    if (tab === 'disputes') {
      this.#api.disputes(100).pipe(finalize(() => this.loading.set(false))).subscribe({
        next: response => this.handleDisputes(response),
        error: err => this.handleError(err),
      });
      return;
    }
    this.#api.audit(this.auditTake).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => this.handleAudit(response),
      error: err => this.handleError(err),
    });
  }

  disputePublicId(row: SecureShipmentDispute): string {
    if (row.publicId) return row.publicId;
    const match = this.shipments().find(s => s.id === row.secureShipmentId);
    return match?.publicId ?? '';
  }

  metadataPretty(raw?: string | null): string {
    if (!raw) return '-';
    try {
      return JSON.stringify(JSON.parse(raw), null, 2);
    } catch {
      return raw;
    }
  }

  private handleList(response: { status?: boolean; value?: SecureShipmentSummary[]; data?: SecureShipmentSummary[]; msg?: string }): void {
    if (response.status === false) {
      this.error.set(response.msg ?? 'No se pudo cargar envíos seguros.');
      this.shipments.set([]);
      return;
    }
    this.shipments.set((response.value ?? response.data ?? []) as SecureShipmentSummary[]);
  }

  private handleDisputes(response: { status?: boolean; value?: SecureShipmentDispute[]; data?: SecureShipmentDispute[]; msg?: string }): void {
    if (response.status === false) {
      this.error.set(response.msg ?? 'No se pudieron cargar disputas.');
      this.disputes.set([]);
      return;
    }
    const items = (response.value ?? response.data ?? []) as SecureShipmentDispute[];
    this.disputes.set(items);
    this.#badges.openDisputes.set(items.length);
    if (items.length) {
      this.#api.list({ take: 500 }).subscribe({
        next: listResponse => {
          const list = (listResponse.value ?? listResponse.data ?? []) as SecureShipmentSummary[];
          this.shipments.set(list);
          this.disputes.set(items.map(d => ({
            ...d,
            publicId: list.find(s => s.id === d.secureShipmentId)?.publicId,
          })));
        },
      });
    }
  }

  private handleAudit(response: { status?: boolean; value?: SecureShipmentAuditEvent[]; data?: SecureShipmentAuditEvent[]; msg?: string }): void {
    if (response.status === false) {
      this.error.set(response.msg ?? 'No se pudo cargar auditoría secure_*.');
      this.auditEvents.set([]);
      return;
    }
    this.auditEvents.set((response.value ?? response.data ?? []) as SecureShipmentAuditEvent[]);
  }

  private handleError(err: unknown): void {
    this.error.set(this.#errors.getErrorMessage(err));
  }
}
