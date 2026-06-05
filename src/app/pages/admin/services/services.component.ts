import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminCatalogService } from '../../../core/admin-api/admin-catalog.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';
import { Service } from '../../../interfaces/service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';

@Component({
  selector: 'app-admin-services',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './services.component.html',
  styleUrl: './services.component.scss',
})
export class AdminServicesComponent implements OnInit {
  #adminCatalogService = inject(AdminCatalogService);
  #apiErrorService = inject(ApiErrorService);
  #alertService = inject(AlertService);
  #businessContext = inject(BusinessContextService);

  selectedBusinessId = '';
  selectedServiceId = '';
  loading = signal(false);
  error = signal('');
  usingLegacyListEndpoint = signal(true);
  services = signal<Service[]>([]);
  canSelectBusiness = () => this.#businessContext.canSelectBusiness();

  servicePayload = {
    name: '',
    description: '',
    price: 0,
  };

  ngOnInit(): void {
    this.selectedBusinessId = this.#businessContext.activeBusinessId();
    if (this.selectedBusinessId) this.loadServices();
  }

  loadServices() {
    this.syncSelectedBusiness();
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
    this.syncSelectedBusiness();
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId) return;
    this.loading.set(true);
    this.#adminCatalogService
      .createService(businessId, { ...this.servicePayload })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.#alertService.displaySuccess('Servicio creado.');
          this.loadServices();
        },
        error: (err) => {
          this.loading.set(false);
          this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
        },
      });
  }

  updateService() {
    this.syncSelectedBusiness();
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId || !this.selectedServiceId) return;
    this.loading.set(true);
    this.#adminCatalogService
      .updateService(businessId, this.selectedServiceId, { ...this.servicePayload })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.#alertService.displaySuccess('Servicio actualizado.');
          this.loadServices();
        },
        error: (err) => {
          this.loading.set(false);
          this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
        },
      });
  }

  deleteService(serviceId: number | string) {
    this.syncSelectedBusiness();
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId) return;
    this.loading.set(true);
    this.#adminCatalogService.deleteService(businessId, serviceId).subscribe({
      next: () => {
        this.loading.set(false);
        this.#alertService.displaySuccess('Servicio eliminado.');
        this.services.update((list) => list.filter((x) => x.id !== serviceId));
      },
      error: (err) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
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
