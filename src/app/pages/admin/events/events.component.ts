import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminEventsService } from '../../../core/admin-api/admin-events.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';

@Component({
  selector: 'app-admin-events',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './events.component.html',
  styleUrl: './events.component.scss',
})
export class AdminEventsComponent implements OnInit {
  #adminEventsService = inject(AdminEventsService);
  #apiErrorService = inject(ApiErrorService);
  #alertService = inject(AlertService);
  #businessContext = inject(BusinessContextService);

  selectedBusinessId = '';
  loading = signal(false);
  error = signal('');
  usingLegacyListEndpoint = signal(true);
  events = signal<any[]>([]);
  canSelectBusiness = () => this.#businessContext.canSelectBusiness();

  ngOnInit(): void {
    this.selectedBusinessId = this.#businessContext.activeBusinessId();
    if (this.selectedBusinessId) this.loadEvents();
  }

  loadEvents() {
    this.syncSelectedBusiness();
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

  publishEvent(eventId: number | string) {
    this.loading.set(true);
    this.#adminEventsService.publishEvent(eventId).subscribe({
      next: () => {
        this.loading.set(false);
        this.#alertService.displaySuccess('Evento publicado.');
      },
      error: (err) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  cancelEvent(eventId: number | string) {
    this.loading.set(true);
    this.#adminEventsService.cancelEvent(eventId).subscribe({
      next: () => {
        this.loading.set(false);
        this.#alertService.displaySuccess('Evento cancelado.');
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
}
