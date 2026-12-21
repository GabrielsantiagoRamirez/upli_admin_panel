import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AdminEventsService } from '../../../core/admin-api/admin-events.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessMembershipContextService } from '../../../core/admin-api/business-membership-context.service';
import { AdminApiErrorHandler } from '../../../core/admin-api/admin-api-error.handler';
import { extractApiPaged } from '../../../core/admin-api/admin-list.util';
import { AdminEntitySearchComponent, EntitySearchSelection } from '../../../shared/admin-entity-search/admin-entity-search.component';
import { MediaUploaderComponent } from '../../../shared/media-uploader/media-uploader.component';
import { MediaItem } from '../../../core/admin-api/media.models';
import { PrivateMediaDirective } from '../../../shared/private-media/private-media.directive';

@Component({
  selector: 'app-admin-events',
  standalone: true,
  imports: [CommonModule, FormsModule, MediaUploaderComponent, PrivateMediaDirective, AdminEntitySearchComponent],
  templateUrl: './events.component.html',
  styleUrl: './events.component.scss',
})
export class AdminEventsComponent implements OnInit {
  #adminEventsService = inject(AdminEventsService);
  #apiErrorService = inject(ApiErrorService);
  #alertService = inject(AlertService);
  #businessContext = inject(BusinessContextService);
  #sessionService = inject(AdminSessionService);
  #membershipContext = inject(BusinessMembershipContextService);
  #apiErrorHandler = inject(AdminApiErrorHandler);
  #route = inject(ActivatedRoute);

  selectedBusinessId = '';
  loading = signal(false);
  error = signal('');
  usingLegacyListEndpoint = signal(true);
  events = signal<any[]>([]);
  totalPages = signal(1);
  listFilters = { page: 1, pageSize: 20, businessId: '', businessCiervoId: '', q: '' };
  eventTitleOptions = computed(() => {
    const titles = new Set<string>();
    for (const event of this.events()) {
      const title = String(event?.title ?? event?.name ?? '').trim();
      if (title) titles.add(title);
    }
    return [...titles].sort((a, b) => a.localeCompare(b, 'es'));
  });
  canSelectBusiness = () => this.#businessContext.canSelectBusiness();
  isSuperAdmin = () => this.#sessionService.isSuperAdmin();
  isStaff = () => this.#sessionService.isBusinessStaff();
  canView = () => !this.isStaff() || this.#sessionService.hasPermission('events.view');
  canCreate = () => this.#membershipContext.canCreateForStaff('events', !this.isStaff() || this.#sessionService.hasPermission('events.create'));
  canEdit = () => !this.isStaff() || this.#sessionService.hasPermission('events.edit');
  selectedEventId = '';
  eventPayload: Record<string, unknown> = this.emptyPayload();
  eventMedia: MediaItem | null = null;

  ngOnInit(): void {
    this.selectedBusinessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#businessContext.activeBusinessId();
    if (!this.isSuperAdmin() && this.selectedBusinessId) {
      this.#businessContext.setSelectedBusinessId(this.selectedBusinessId);
      this.eventPayload['clubId'] = this.selectedBusinessId;
      this.eventPayload['businessId'] = this.selectedBusinessId;
    }
    if (this.selectedBusinessId || this.isSuperAdmin()) this.loadEvents();
  }

  loadEvents() {
    this.syncSelectedBusiness();
    if (!this.canView()) {
      this.events.set([]);
      this.error.set('No tienes permiso para ver este modulo.');
      return;
    }
    if (this.isSuperAdmin()) {
      this.loading.set(true);
      this.error.set('');
      this.usingLegacyListEndpoint.set(false);
      this.#adminEventsService.getGlobalEvents(this.listFilters).subscribe({
        next: (response) => {
          this.loading.set(false);
          if (response.status === false || response.success === false) {
            this.error.set(response.message ?? response.msg ?? 'No se pudieron cargar eventos.');
            this.events.set([]);
            return;
          }
          const paged = extractApiPaged<Record<string, unknown>>(response);
          this.events.set(paged.items);
          this.totalPages.set(paged.totalPages);
        },
        error: (err) => {
          this.loading.set(false);
          this.error.set(this.#apiErrorService.getErrorMessage(err));
        },
      });
      return;
    }

    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId) {
      this.error.set('Selecciona un negocio para consultar eventos.');
      return;
    }

    this.loading.set(true);
    this.error.set('');
    this.usingLegacyListEndpoint.set(false);
    this.#adminEventsService.getEventsByBusiness(businessId).subscribe({
      next: (response) => {
        this.loading.set(false);
        this.events.set((this.extractData(response) as any[]) ?? []);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  private syncSelectedBusiness(): void {
    if (this.canSelectBusiness()) {
      this.#businessContext.setSelectedBusinessId(this.selectedBusinessId);
    }
  }

  saveEvent(): void {
    if (this.selectedEventId) {
      this.updateEvent();
      return;
    }
    this.createEvent();
  }

  createEvent(): void {
    if (!this.canCreate()) {
      this.#alertService.displayError('No tienes permiso para crear en este modulo.');
      return;
    }
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId) return;
    this.loading.set(true);
    this.#alertService.clear();
    this.#adminEventsService.createEvent(this.buildEventPayload(businessId)).subscribe({
      next: (response) => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.#alertService.displayError(response.message ?? response.msg ?? 'No se pudo crear el evento.');
          return;
        }
        this.#alertService.displaySuccess('Evento guardado. Debe ser aprobado antes de mostrarse al cliente.');
        this.resetForm();
        this.loadEvents();
      },
      error: (err) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  updateEvent(): void {
    if (!this.canEdit()) {
      this.#alertService.displayError('No tienes permiso para editar este registro.');
      return;
    }
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId || !this.selectedEventId) return;
    this.loading.set(true);
    this.#alertService.clear();
    this.#adminEventsService.updateEvent(this.selectedEventId, this.buildEventPayload(businessId)).subscribe({
      next: (response) => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.#alertService.displayError(response.message ?? response.msg ?? 'No se pudo actualizar el evento.');
          return;
        }
        this.#alertService.displaySuccess('Evento guardado. Debe ser aprobado antes de mostrarse al cliente.');
        this.resetForm();
        this.loadEvents();
      },
      error: (err) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  editEvent(event: Record<string, unknown>): void {
    this.selectedEventId = String(event['id'] ?? '');
    this.eventPayload = {
      title: event['title'] ?? event['name'] ?? '',
      description: event['description'] ?? '',
      startDate: this.toDateTimeLocal(event['startDate'] ?? event['startsAt']),
      endDate: this.toDateTimeLocal(event['endDate'] ?? event['endsAt']),
      clubId: event['clubId'] ?? event['businessId'] ?? this.#businessContext.activeBusinessId(),
      businessId: event['businessId'] ?? event['clubId'] ?? this.#businessContext.activeBusinessId(),
    };
    this.eventMedia = this.extractMedia(event);
  }

  resetForm(): void {
    this.selectedEventId = '';
    this.eventPayload = this.emptyPayload();
    this.eventMedia = null;
  }

  mediaId(item: Record<string, unknown>): number | string | null { return this.extractMedia(item)?.id ?? null; }

  onBusinessPicked(selection: EntitySearchSelection): void {
    this.listFilters.businessId = selection.id ?? '';
    this.listFilters.businessCiervoId = selection.ciervoId ?? '';
    this.selectedBusinessId = selection.id ?? '';
  }

  loadEventsPage(page: number): void {
    this.listFilters.page = page;
    this.loadEvents();
  }

  private extractMedia(item: Record<string, unknown>): MediaItem | null {
    const raw = (item['image'] ?? item['media']) as Record<string, unknown> | undefined;
    const id = raw?.['id'] ?? item['mediaId'] ?? item['imageId'];
    return id ? { id: id as string | number } : null;
  }

  publishEvent(eventId: number | string) {
    if (!this.canEdit()) {
      this.#alertService.displayError('No tienes permiso para editar este registro.');
      return;
    }
    this.loading.set(true);
    this.#alertService.clear();
    this.#adminEventsService.publishEvent(eventId).subscribe({
      next: (response) => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.#alertService.displayError(response.message ?? response.msg ?? 'No se pudo publicar el evento.');
          return;
        }
        this.#alertService.displaySuccess('Evento guardado. Debe ser aprobado antes de mostrarse al cliente.');
        this.loadEvents();
      },
      error: (err) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  cancelEvent(eventId: number | string) {
    if (!this.canEdit()) {
      this.#alertService.displayError('No tienes permiso para editar este registro.');
      return;
    }
    this.loading.set(true);
    this.#alertService.clear();
    this.#adminEventsService.cancelEvent(eventId).subscribe({
      next: (response) => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.#alertService.displayError(response.message ?? response.msg ?? 'No se pudo cancelar el evento.');
          return;
        }
        this.#alertService.displaySuccess('Evento cancelado.');
        this.loadEvents();
      },
      error: (err) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  private extractData(response: ApiResponse<unknown> | null): unknown {
    if (!response) return null;
    return response.value ?? response.data ?? null;
  }

  private buildEventPayload(businessId: string): Record<string, unknown> {
    return {
      ...this.eventPayload,
      clubId: Number(businessId),
      businessId: Number(businessId),
    };
  }

  private emptyPayload(): Record<string, unknown> {
    const businessId = this.#businessContext.activeBusinessId();
    return {
      title: '',
      description: '',
      startDate: '',
      endDate: '',
      clubId: businessId,
      businessId,
    };
  }

  private toDateTimeLocal(value: unknown): string {
    if (!value) return '';
    const date = new Date(String(value));
    if (Number.isNaN(date.getTime())) return String(value);
    return date.toISOString().slice(0, 16);
  }
}
