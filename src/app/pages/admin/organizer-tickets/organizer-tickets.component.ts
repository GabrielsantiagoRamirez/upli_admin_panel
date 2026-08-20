import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AdminApiErrorHandler } from '../../../core/admin-api/admin-api-error.handler';
import {
  OrganizerEventListItem,
  OrganizerEventPayload,
  TICKET_CATEGORIES,
  TicketsAttendanceReport,
  TicketsSalesReport,
  emptyOrganizerEventPayload,
  organizerStatusLabel,
  toDateTimeLocal,
  toOrganizerEventId,
} from '../../../core/admin-api/admin-organizer-tickets.models';
import { AdminOrganizerTicketsService } from '../../../core/admin-api/admin-organizer-tickets.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { BusinessMembershipContextService } from '../../../core/admin-api/business-membership-context.service';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-organizer-tickets',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './organizer-tickets.component.html',
  styleUrl: './organizer-tickets.component.scss',
})
export class OrganizerTicketsComponent implements OnInit {
  #api = inject(AdminOrganizerTicketsService);
  #session = inject(AdminSessionService);
  #membership = inject(BusinessMembershipContextService);
  #context = inject(BusinessContextService);
  #errors = inject(ApiErrorService);
  #apiErrors = inject(AdminApiErrorHandler);
  #alerts = inject(AlertService);
  #route = inject(ActivatedRoute);

  readonly categories = TICKET_CATEGORIES;
  readonly statusLabel = organizerStatusLabel;

  loading = signal(false);
  reportBusy = signal(false);
  error = signal('');
  items = signal<OrganizerEventListItem[]>([]);
  selectedId = signal('');
  sales = signal<TicketsSalesReport | null>(null);
  attendance = signal<TicketsAttendanceReport | null>(null);
  form: OrganizerEventPayload = emptyOrganizerEventPayload();

  isStaff = () => this.#session.isBusinessStaff();
  canCreate = () =>
    this.#membership.canCreateForStaff(
      'events',
      !this.isStaff() || this.#session.hasPermission('events.create')
    );
  canEdit = () => !this.isStaff() || this.#session.hasPermission('events.edit');

  scannerPath = () => {
    const businessId = this.#context.activeBusinessId();
    if (this.#session.isBusinessOwner() && businessId) {
      return `/owner/businesses/${businessId}/qr-scanner`;
    }
    if (this.#session.isBusinessStaff()) return '/staff/qr-scanner';
    return '/admin/qr-scanner';
  };

  ngOnInit(): void {
    const businessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#context.activeBusinessId();
    if (businessId) this.#context.setSelectedBusinessId(businessId);
    this.form = emptyOrganizerEventPayload(Number(businessId) || 0);
    this.load();
  }

  load(): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId) {
      this.error.set('Selecciona un negocio para gestionar tickets.');
      this.items.set([]);
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.#api.listByBusiness(businessId).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudieron cargar los eventos.');
          return;
        }
        this.items.set(response.value ?? response.data ?? []);
      },
      error: err => this.error.set(this.#errors.getErrorMessage(err)),
    });
  }

  save(): void {
    if (!this.validateForm()) return;
    this.selectedId() ? this.update() : this.create();
  }

  create(): void {
    const businessId = this.#context.activeBusinessId();
    if (!businessId || !this.canCreate()) return;
    this.form.businessId = Number(businessId);
    this.loading.set(true);
    this.#api.create(this.form).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.#alerts.displayError(response.msg ?? 'No se pudo crear el evento.');
          return;
        }
        const created = response.value ?? response.data;
        this.#alerts.displaySuccess(response.msg ?? 'Evento creado (pendiente / borrador).');
        if (created?.eventId) {
          this.selectedId.set(created.eventId);
        }
        this.load();
      },
      error: err => this.#apiErrors.fail(err),
    });
  }

  update(): void {
    const id = this.selectedId();
    const businessId = this.#context.activeBusinessId();
    if (!id || !businessId || !this.canEdit()) return;
    this.form.businessId = Number(businessId);
    this.loading.set(true);
    this.#api.update(id, this.form).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.#alerts.displayError(response.msg ?? 'No se pudo actualizar el evento.');
          return;
        }
        this.#alerts.displaySuccess('Evento actualizado.');
        this.load();
      },
      error: err => this.#apiErrors.fail(err),
    });
  }

  edit(item: OrganizerEventListItem): void {
    const businessId = Number(this.#context.activeBusinessId()) || 0;
    this.selectedId.set(toOrganizerEventId(item.eventId));
    this.form = {
      businessId,
      title: item.title,
      description: item.description ?? '',
      startsAt: toDateTimeLocal(item.startsAt),
      endsAt: toDateTimeLocal(item.endsAt),
      category: item.category || 'events',
      imageUrl: String(item['imageUrl'] ?? ''),
      isKidsEvent: !!item.isKidsEvent,
      minAge: item['minAge'] != null ? Number(item['minAge']) : null,
      maxAge: item['maxAge'] != null ? Number(item['maxAge']) : null,
      ticketPrice: item.ticketPrice ?? null,
      ticketCapacity: item.ticketCapacity ?? null,
      currency: item.currency || 'COP',
    };
    this.sales.set(null);
    this.attendance.set(null);
  }

  publish(item?: OrganizerEventListItem): void {
    const id = item ? toOrganizerEventId(item.eventId) : this.selectedId();
    if (!id || !this.canEdit()) return;
    this.loading.set(true);
    this.#api.publish(id).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.#alerts.displayError(response.msg ?? 'No se pudo publicar.');
          return;
        }
        const published = response.value?.published ?? response.data?.published;
        this.#alerts.displaySuccess(
          published ? 'Evento publicado.' : 'Solicitud de publicacion enviada (pendiente de aprobacion).'
        );
        this.load();
      },
      error: err => this.#apiErrors.fail(err),
    });
  }

  remove(item: OrganizerEventListItem): void {
    if (!this.canEdit() || !confirm(`Eliminar / desactivar "${item.title}"?`)) return;
    this.loading.set(true);
    this.#api.delete(toOrganizerEventId(item.eventId)).pipe(finalize(() => this.loading.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.#alerts.displayError(response.msg ?? 'No se pudo eliminar.');
          return;
        }
        this.#alerts.displaySuccess('Evento eliminado.');
        if (this.selectedId() === toOrganizerEventId(item.eventId)) this.resetForm();
        this.load();
      },
      error: err => this.#apiErrors.fail(err),
    });
  }

  loadReports(item?: OrganizerEventListItem): void {
    const id = item ? toOrganizerEventId(item.eventId) : this.selectedId();
    if (!id) {
      this.#alerts.displayError('Selecciona un evento.');
      return;
    }
    this.selectedId.set(id);
    this.reportBusy.set(true);
    this.sales.set(null);
    this.attendance.set(null);
    this.#api.sales(id).subscribe({
      next: response => {
        if (response.status === false) {
          this.#alerts.displayError(response.msg ?? 'No se pudo cargar ventas.');
          return;
        }
        this.sales.set((response.value ?? response.data ?? null) as TicketsSalesReport | null);
      },
      error: err => this.#apiErrors.fail(err),
    });
    this.#api.attendance(id).pipe(finalize(() => this.reportBusy.set(false))).subscribe({
      next: response => {
        if (response.status === false) {
          this.#alerts.displayError(response.msg ?? 'No se pudo cargar asistencia.');
          return;
        }
        this.attendance.set((response.value ?? response.data ?? null) as TicketsAttendanceReport | null);
      },
      error: err => this.#apiErrors.fail(err),
    });
  }

  resetForm(): void {
    const businessId = Number(this.#context.activeBusinessId()) || 0;
    this.selectedId.set('');
    this.form = emptyOrganizerEventPayload(businessId);
    this.sales.set(null);
    this.attendance.set(null);
  }

  formatDate(value: unknown): string {
    if (!value) return '-';
    const date = new Date(String(value));
    return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString('es-CO');
  }

  formatMoney(value: unknown, currency = 'COP'): string {
    const amount = Number(value ?? 0);
    try {
      return new Intl.NumberFormat('es-CO', { style: 'currency', currency }).format(amount);
    } catch {
      return `${amount} ${currency}`;
    }
  }

  private validateForm(): boolean {
    if (!this.form.title.trim()) {
      this.#alerts.displayError('El titulo es obligatorio.');
      return false;
    }
    if (!this.#context.activeBusinessId()) {
      this.#alerts.displayError('Selecciona un negocio.');
      return false;
    }
    if (this.form.startsAt && this.form.endsAt && this.form.startsAt >= this.form.endsAt) {
      this.#alerts.displayError('La fecha de inicio debe ser anterior a la de fin.');
      return false;
    }
    return true;
  }
}
