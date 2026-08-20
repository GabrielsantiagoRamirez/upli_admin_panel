import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AdminCatalogService } from '../../../core/admin-api/admin-catalog.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';
import { Service } from '../../../interfaces/service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessMembershipContextService } from '../../../core/admin-api/business-membership-context.service';
import { AdminApiErrorHandler } from '../../../core/admin-api/admin-api-error.handler';
import { extractApiPaged } from '../../../core/admin-api/admin-list.util';
import { AdminEntitySearchComponent, EntitySearchSelection } from '../../../shared/admin-entity-search/admin-entity-search.component';

@Component({
  selector: 'app-admin-services',
  standalone: true,
  imports: [CommonModule, FormsModule, AdminEntitySearchComponent],
  templateUrl: './services.component.html',
  styleUrl: './services.component.scss',
})
export class AdminServicesComponent implements OnInit {
  #adminCatalogService = inject(AdminCatalogService);
  #apiErrorService = inject(ApiErrorService);
  #alertService = inject(AlertService);
  #businessContext = inject(BusinessContextService);
  #sessionService = inject(AdminSessionService);
  #membershipContext = inject(BusinessMembershipContextService);
  #apiErrorHandler = inject(AdminApiErrorHandler);
  #route = inject(ActivatedRoute);

  selectedBusinessId = '';
  selectedServiceId = '';
  loading = signal(false);
  error = signal('');
  usingLegacyListEndpoint = signal(true);
  services = signal<Service[]>([]);
  totalPages = signal(1);
  listFilters = { page: 1, pageSize: 20, businessId: '', businessCiervoId: '', q: '' };
  serviceNameOptions = computed(() => {
    const names = new Set<string>();
    for (const service of this.services()) {
      const name = this.serviceName(service);
      if (name) names.add(name);
    }
    return [...names].sort((a, b) => a.localeCompare(b, 'es'));
  });
  canSelectBusiness = () => this.#businessContext.canSelectBusiness();
  isSuperAdmin = () => this.#sessionService.isSuperAdmin();
  isStaff = () => this.#sessionService.isBusinessStaff();
  canView = () => !this.isStaff() || this.#sessionService.hasPermission('services.view');
  canCreate = () => this.#membershipContext.canCreateForStaff('services', !this.isStaff() || this.#sessionService.hasPermission('services.create'));
  canEdit = () => !this.isStaff() || this.#sessionService.hasPermission('services.edit');

  servicePayload = {
    name: '',
    description: '',
    price: 0,
    basePrice: 0,
    currency: 'COP',
    statusId: 1,
    isActive: true,
  };

  ngOnInit(): void {
    this.selectedBusinessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#businessContext.activeBusinessId();
    if (!this.isSuperAdmin() && this.selectedBusinessId) {
      this.#businessContext.setSelectedBusinessId(this.selectedBusinessId);
    }
    if (this.selectedBusinessId || this.isSuperAdmin()) this.loadServices();
  }

  loadServices() {
    this.syncSelectedBusiness();
    if (!this.canView()) {
      this.services.set([]);
      this.error.set('No tienes permiso para ver este modulo.');
      return;
    }
    if (this.isSuperAdmin()) {
      this.loading.set(true);
      this.error.set('');
      this.usingLegacyListEndpoint.set(false);
      this.#adminCatalogService.getGlobalServices(this.listFilters).subscribe({
        next: (response) => {
          this.loading.set(false);
          if (response.status === false || response.success === false) {
            this.error.set(response.message ?? response.msg ?? 'No se pudieron cargar servicios.');
            this.services.set([]);
            return;
          }
          const paged = extractApiPaged<Service>(response);
          this.services.set(paged.items);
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
      this.error.set('Selecciona un negocio para consultar servicios.');
      return;
    }
    this.loading.set(true);
    this.error.set('');
    this.usingLegacyListEndpoint.set(false);
    this.#adminCatalogService.getServices(businessId).subscribe({
      next: (response) => {
        this.loading.set(false);
        this.services.set((this.extractData(response) as Service[]) ?? []);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  createService() {
    if (!this.canCreate()) {
      this.#alertService.displayError('No tienes permiso para crear en este modulo.');
      return;
    }
    this.syncSelectedBusiness();
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId) return;
    this.loading.set(true);
    this.#adminCatalogService
      .createService(businessId, this.buildPayload())
      .subscribe({
        next: (response) => {
          this.loading.set(false);
          if (response.status === false || response.success === false) {
            this.#alertService.displayError(response.message ?? response.msg ?? 'No se pudo crear el servicio.');
            return;
          }
          this.#alertService.displaySuccess('Servicio guardado. Queda pendiente de aprobacion.');
          this.loadServices();
        },
        error: (err) => {
          this.loading.set(false);
          this.#apiErrorHandler.fail(err);
        },
      });
  }

  updateService() {
    if (!this.canEdit()) {
      this.#alertService.displayError('No tienes permiso para editar este registro.');
      return;
    }
    this.syncSelectedBusiness();
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId || !this.selectedServiceId) return;
    this.loading.set(true);
    this.#adminCatalogService
      .updateService(businessId, this.selectedServiceId, this.buildPayload())
      .subscribe({
        next: (response) => {
          this.loading.set(false);
          if (response.status === false || response.success === false) {
            this.#alertService.displayError(response.message ?? response.msg ?? 'No se pudo actualizar el servicio.');
            return;
          }
          this.#alertService.displaySuccess('Servicio guardado. Queda pendiente de aprobacion.');
          this.loadServices();
        },
        error: (err) => {
          this.loading.set(false);
          this.#apiErrorHandler.fail(err);
        },
      });
  }

  deleteService(serviceId: number | string) {
    if (!this.canEdit()) {
      this.#alertService.displayError('No tienes permiso para editar este registro.');
      return;
    }
    this.syncSelectedBusiness();
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId) return;
    this.loading.set(true);
    this.#adminCatalogService.deleteService(businessId, serviceId).subscribe({
      next: () => {
        this.loading.set(false);
        this.#alertService.displaySuccess('Servicio eliminado.');
        this.services.update((list) => list.filter((x) => String(x.id) !== String(serviceId)));
      },
      error: (err) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  editService(service: Service): void {
    this.selectedServiceId = String(service.id ?? '');
    this.servicePayload = {
      name: String((service as any).name ?? service.title ?? ''),
      description: service.description ?? '',
      price: Number((service as any).price ?? (service as any).basePrice ?? 0),
      basePrice: Number((service as any).basePrice ?? (service as any).price ?? 0),
      currency: String((service as any).currency ?? 'COP'),
      statusId: Number((service as any).statusId ?? 1),
      isActive: Boolean((service as any).isActive ?? true),
    };
  }

  serviceName(service: Service): string {
    const record = service as unknown as Record<string, unknown>;
    return String(record['name'] ?? record['title'] ?? record['displayName'] ?? `Servicio #${service.id}`);
  }

  onBusinessPicked(selection: EntitySearchSelection): void {
    this.listFilters.businessId = selection.id ?? '';
    this.listFilters.businessCiervoId = selection.ciervoId ?? '';
    this.selectedBusinessId = selection.id ?? '';
  }

  loadServicesPage(page: number): void {
    this.listFilters.page = page;
    this.loadServices();
  }

  resetForm(): void {
    this.selectedServiceId = '';
    this.servicePayload = {
      name: '',
      description: '',
      price: 0,
      basePrice: 0,
      currency: 'COP',
      statusId: 1,
      isActive: true,
    };
  }

  private buildPayload(): Record<string, unknown> {
    const price = Number(this.servicePayload.price || this.servicePayload.basePrice || 0);
    return {
      ...this.servicePayload,
      title: this.servicePayload.name,
      price,
      basePrice: price,
      isActive: Number(this.servicePayload.statusId) === 1,
    };
  }

  private syncSelectedBusiness(): void {
    if (this.canSelectBusiness()) {
      this.#businessContext.setSelectedBusinessId(this.selectedBusinessId);
    }
  }

  private extractData(response: ApiResponse<unknown> | null): unknown {
    if (!response) return null;
    return response.value ?? response.data ?? null;
  }
}
