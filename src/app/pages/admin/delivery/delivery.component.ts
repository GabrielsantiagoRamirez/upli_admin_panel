import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { AdminDeliveryService, DeliveryRecord } from '../../../core/admin-api/admin-delivery.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-admin-delivery',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './delivery.component.html',
  styleUrl: './delivery.component.scss',
})
export class AdminDeliveryComponent implements OnInit {
  #service = inject(AdminDeliveryService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);

  applications = signal<DeliveryRecord[]>([]);
  detail = signal<DeliveryRecord | null>(null);
  performance = signal<unknown>(null);
  loading = signal(false);
  error = signal('');

  ngOnInit(): void {
    this.load();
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

  value(item: DeliveryRecord | null, ...keys: string[]): unknown {
    if (!item) return '-';
    return keys.map(key => item[key]).find(value => value !== undefined && value !== null && value !== '') ?? '-';
  }

  isPending(item: DeliveryRecord): boolean {
    return String(this.value(item, 'status', 'statusName')).toLowerCase() === 'pendingapproval';
  }

  private extractItems(value: unknown): DeliveryRecord[] {
    if (Array.isArray(value)) return value;
    if (value && typeof value === 'object' && Array.isArray((value as DeliveryRecord)['items'])) {
      return (value as { items: DeliveryRecord[] }).items;
    }
    return [];
  }
}
