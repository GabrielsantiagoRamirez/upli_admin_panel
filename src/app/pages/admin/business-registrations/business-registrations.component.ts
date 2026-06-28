import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessRegistrationStatusResponse } from '../../../core/admin-api/business-registration.models';
import { BusinessRegistrationService } from '../../../core/admin-api/business-registration.service';
import { AlertService } from '../../../services/alert.service';
import { LocationCatalogService } from '../../../shared/locations/location-catalog.service';
import { LocationSelectorComponent } from '../../../shared/locations/location-selector/location-selector.component';
import { LocationFields } from '../../../shared/locations/location-value.models';

@Component({
  selector: 'app-admin-business-registrations',
  standalone: true,
  imports: [CommonModule, FormsModule, LocationSelectorComponent],
  templateUrl: './business-registrations.component.html',
  styleUrl: './business-registrations.component.scss',
})
export class AdminBusinessRegistrationsComponent implements OnInit {
  #service = inject(BusinessRegistrationService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);
  #locationCatalog = inject(LocationCatalogService);

  loading = signal(false);
  error = signal('');
  items = signal<BusinessRegistrationStatusResponse[]>([]);
  filteredItems = signal<BusinessRegistrationStatusResponse[]>([]);
  filterLocation: LocationFields = { country: '', state: '', city: '' };
  selected = signal<BusinessRegistrationStatusResponse | null>(null);
  reviewNotes = '';

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set('');
    this.#service.getAdminRegistrations().subscribe({
      next: response => {
        this.loading.set(false);
        if (response.status === false) {
          this.error.set(response.msg ?? 'No se pudieron cargar las solicitudes.');
          return;
        }
        const value = response.value ?? response.data ?? [];
        this.items.set(Array.isArray(value) ? value : []);
        this.applyFilters();
      },
      error: error => {
        this.loading.set(false);
        this.error.set(this.#errors.getErrorMessage(error));
      },
    });
  }

  open(item: BusinessRegistrationStatusResponse): void {
    const id = this.idOf(item);
    if (!id) return;
    this.loading.set(true);
    this.#service.getAdminRegistration(id).subscribe({
      next: response => {
        this.loading.set(false);
        if (response.status === false) return this.#alerts.displayError(response.msg ?? 'No se pudo cargar detalle.');
        this.selected.set((response.value ?? response.data ?? item) as BusinessRegistrationStatusResponse);
      },
      error: error => {
        this.loading.set(false);
        this.#alerts.displayError(this.#errors.getErrorMessage(error));
      },
    });
  }

  act(action: 'approve' | 'reject' | 'requestChanges' | 'suspend'): void {
    const selected = this.selected();
    const id = selected ? this.idOf(selected) : null;
    if (!id) return;
    const needsNotes = action !== 'approve';
    const notes = this.reviewNotes.trim();
    if (needsNotes && !notes) {
      this.#alerts.displayError('Escribe el motivo para continuar.');
      return;
    }
    if (!confirm('Confirmar accion sobre este comercio.')) return;
    const request$ = action === 'approve'
      ? this.#service.approve(id, notes || undefined)
      : action === 'reject'
        ? this.#service.reject(id, notes)
        : action === 'requestChanges'
          ? this.#service.requestChanges(id, notes)
          : this.#service.suspend(id, notes);
    this.loading.set(true);
    request$.subscribe({
      next: response => {
        this.loading.set(false);
        if (response.status === false) return this.#alerts.displayError(response.msg ?? 'No se pudo completar la accion.');
        this.#alerts.displaySuccess('Accion registrada.');
        this.reviewNotes = '';
        this.selected.set((response.value ?? response.data ?? selected) as BusinessRegistrationStatusResponse);
        this.load();
      },
      error: error => {
        this.loading.set(false);
        this.#alerts.displayError(this.#errors.getErrorMessage(error));
      },
    });
  }

  idOf(item: BusinessRegistrationStatusResponse): string | number | null {
    return item.id ?? item.businessId ?? null;
  }

  onFilterLocationChange(next: LocationFields): void {
    this.filterLocation = next;
    this.applyFilters();
  }

  private applyFilters(): void {
    this.filteredItems.set(
      this.items().filter(item => {
        const countryCode = this.#locationCatalog.getCountryCode(
          String(item['pais'] ?? item.countryCode ?? item.country ?? '')
        );
        const state = String(item['regionName'] ?? item['departmentName'] ?? item['state'] ?? '');
        const city = String(item['communeName'] ?? item['cityName'] ?? item.city ?? item['ciudad'] ?? '');
        const matchesCountry = !this.filterLocation.country || countryCode === this.filterLocation.country;
        const matchesState = !this.filterLocation.state || state === this.filterLocation.state;
        const matchesCity = !this.filterLocation.city || city === this.filterLocation.city;
        return matchesCountry && matchesState && matchesCity;
      })
    );
  }
}
