import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminDeliveryService, DeliveryRecord } from '../../../core/admin-api/admin-delivery.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';
import { DeliverySettlementAccountReview, SettlementAccountStatus } from '../../../core/admin-api/admin-delivery.models';

@Component({
  selector: 'app-admin-delivery',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './delivery.component.html',
  styleUrl: './delivery.component.scss',
})
export class AdminDeliveryComponent implements OnInit {
  #service = inject(AdminDeliveryService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);

  applications = signal<DeliveryRecord[]>([]);
  settlementAccounts = signal<DeliverySettlementAccountReview[]>([]);
  detail = signal<DeliveryRecord | null>(null);
  performance = signal<unknown>(null);
  loading = signal(false);
  accountsLoading = signal(false);
  error = signal('');
  accountsError = signal('');
  accountStatus = signal<SettlementAccountStatus>('Pending');
  rejectAccountId = signal<number | null>(null);
  rejectReason = '';

  ngOnInit(): void {
    this.load();
    this.loadSettlementAccounts();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.#service.getApplications().subscribe({
      next: response => {
        this.loading.set(false);
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudieron cargar las solicitudes.');
          return;
        }
        this.applications.set(this.extractItems(response.value ?? response.data).filter(item => this.isPending(item)));
      },
      error: error => {
        this.loading.set(false);
        this.error.set(this.#errors.getErrorMessage(error));
      },
    });
  }

  open(item: DeliveryRecord): void {
    const id = this.value(item, 'id', 'deliveryId', 'userId');
    if (id === '-') return;
    this.#service.getApplication(String(id)).subscribe({
      next: response => {
        if (response.status === false) this.#alerts.displayError(response.msg ?? 'No se pudo cargar el detalle.');
        else this.detail.set((response.value ?? response.data ?? item) as DeliveryRecord);
      },
      error: error => this.#alerts.displayError(this.#errors.getErrorMessage(error)),
    });
  }

  act(item: DeliveryRecord, action: 'approve' | 'reject' | 'suspend'): void {
    const id = this.value(item, 'id', 'deliveryId', 'userId');
    if (id === '-' || !this.isPending(item) || !confirm(`Confirmar accion: ${action}.`)) return;
    this.#service[action](String(id)).subscribe({
      next: response => {
        if (response.status === false) {
          this.#alerts.displayError(response.msg ?? 'No se pudo completar la accion.');
          return;
        }
        this.#alerts.displaySuccess(response.msg ?? 'Estado actualizado.');
        this.detail.set(null);
        this.applications.update(items => items.filter(app => String(this.value(app, 'id', 'deliveryId', 'userId')) !== String(id)));
        this.load();
      },
      error: error => this.#alerts.displayError(this.#errors.getErrorMessage(error)),
    });
  }

  loadPerformance(): void {
    this.#service.adminPerformance().subscribe({
      next: response => {
        if (response.status === false) this.#alerts.displayError(response.msg ?? 'No se pudo cargar performance.');
        else this.performance.set(response.value ?? response.data ?? response);
      },
      error: error => this.#alerts.displayError(this.#errors.getErrorMessage(error)),
    });
  }

  loadSettlementAccounts(): void {
    this.accountsLoading.set(true);
    this.accountsError.set('');
    this.#service.getDeliverySettlementAccounts(this.accountStatus()).subscribe({
      next: response => {
        this.accountsLoading.set(false);
        if (response.status === false) {
          this.accountsError.set(response.msg ?? 'No se pudieron cargar las cuentas de liquidacion.');
          return;
        }
        this.settlementAccounts.set(this.extractAccounts(response.value ?? response.data));
      },
      error: error => {
        this.accountsLoading.set(false);
        this.accountsError.set(this.#errors.getErrorMessage(error));
      },
    });
  }

  setAccountStatus(status: SettlementAccountStatus): void {
    this.accountStatus.set(status);
    this.rejectAccountId.set(null);
    this.rejectReason = '';
    this.loadSettlementAccounts();
  }

  approveAccount(item: DeliverySettlementAccountReview): void {
    const id = this.accountId(item);
    if (!id || !confirm('Aprobar cuenta de liquidacion del domiciliario.')) return;
    this.#service.approveDeliverySettlementAccount(id).subscribe({
      next: response => {
        if (response.status === false) return this.#alerts.displayError(response.msg ?? 'No se pudo aprobar la cuenta.');
        this.#alerts.displaySuccess(response.msg ?? 'Cuenta aprobada.');
        this.loadSettlementAccounts();
      },
      error: error => this.#alerts.displayError(this.#errors.getErrorMessage(error)),
    });
  }

  startRejectAccount(item: DeliverySettlementAccountReview): void {
    const id = this.accountId(item);
    if (!id) return;
    this.rejectAccountId.set(id);
    this.rejectReason = '';
  }

  cancelRejectAccount(): void {
    this.rejectAccountId.set(null);
    this.rejectReason = '';
  }

  rejectAccount(item: DeliverySettlementAccountReview): void {
    const id = this.accountId(item);
    const reason = this.rejectReason.trim();
    if (!id || !reason) return;
    this.#service.rejectDeliverySettlementAccount(id, reason).subscribe({
      next: response => {
        if (response.status === false) return this.#alerts.displayError(response.msg ?? 'No se pudo rechazar la cuenta.');
        this.#alerts.displaySuccess(response.msg ?? 'Cuenta rechazada. Se creo la conversacion de soporte/PQR.');
        this.cancelRejectAccount();
        this.loadSettlementAccounts();
      },
      error: error => this.#alerts.displayError(this.#errors.getErrorMessage(error)),
    });
  }

  value(item: DeliveryRecord | null, ...keys: string[]): unknown {
    if (!item) return '-';
    return keys.map(key => item[key]).find(value => value !== undefined && value !== null && value !== '') ?? '-';
  }

  accountValue(item: DeliverySettlementAccountReview | null, ...keys: string[]): unknown {
    if (!item) return '-';
    return keys.map(key => item[key]).find(value => value !== undefined && value !== null && value !== '') ?? '-';
  }

  accountId(item: DeliverySettlementAccountReview): number | null {
    return Number(this.accountValue(item, 'id', 'accountId')) || null;
  }

  settlementStatusLabel(item: DeliverySettlementAccountReview): string {
    const label = this.accountValue(item, 'verificationStatusName');
    if (label && label !== '-') return String(label);
    const raw = String(this.accountValue(item, 'verificationStatus', 'status') ?? '').trim();
    const normalized = raw.toLowerCase();
    if (normalized === 'approved') return 'Aprobada';
    if (normalized === 'pending') return 'Pendiente';
    if (normalized === 'rejected') return 'Rechazada';
    return raw || '—';
  }

  isPending(item: DeliveryRecord): boolean {
    const status = String(this.value(item, 'status', 'statusName')).toLowerCase().replace(/[_\s-]/g, '');
    if (['approved', 'rejected', 'suspended', 'active'].some(value => status.includes(value))) return false;
    return status.includes('pending') || status === 'submitted' || status === 'review';
  }

  private extractItems(value: unknown): DeliveryRecord[] {
    if (Array.isArray(value)) return value;
    if (value && typeof value === 'object' && Array.isArray((value as DeliveryRecord)['items'])) {
      return (value as { items: DeliveryRecord[] }).items;
    }
    return [];
  }

  private extractAccounts(value: unknown): DeliverySettlementAccountReview[] {
    if (Array.isArray(value)) return value as DeliverySettlementAccountReview[];
    if (value && typeof value === 'object' && Array.isArray((value as DeliveryRecord)['items'])) {
      return (value as { items: DeliverySettlementAccountReview[] }).items;
    }
    return [];
  }
}
