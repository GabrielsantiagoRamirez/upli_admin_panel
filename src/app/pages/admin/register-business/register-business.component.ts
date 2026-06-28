import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessRegistrationService } from '../../../core/admin-api/business-registration.service';
import { AlertService } from '../../../services/alert.service';
import { LocationCatalogService } from '../../../shared/locations/location-catalog.service';
import { LocationSelectorComponent } from '../../../shared/locations/location-selector/location-selector.component';
import { LocationFields } from '../../../shared/locations/location-value.models';
import { BusinessCategoryService } from '../../../services/business-category.service';

@Component({
  selector: 'app-register-business',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, LocationSelectorComponent],
  templateUrl: './register-business.component.html',
  styleUrl: './register-business.component.scss',
})
export class RegisterBusinessComponent implements OnInit {
  #service = inject(BusinessRegistrationService);
  #categoryService = inject(BusinessCategoryService);
  #locationCatalog = inject(LocationCatalogService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);
  #router = inject(Router);

  loading = signal(false);
  geocoding = signal(false);
  geocodeMessage = signal('');
  locationError = signal('');
  readonly categories = this.#categoryService.categories;

  location: LocationFields = { country: 'CO', state: '', city: '' };

  payload = {
    name: '',
    lastname: '',
    email: '',
    password: '',
    phone: '',
    businessName: '',
    businessDescription: '',
    businessCategory: null as number | null,
    businessPhone: '',
    addressLine: '',
    latitude: null as number | null,
    longitude: null as number | null,
  };

  ngOnInit(): void {
    this.#categoryService.load().subscribe();
  }

  async register(): Promise<void> {
    if (!this.payload.name || !this.payload.email || !this.payload.password || !this.payload.businessName) {
      this.#alerts.displayError('Completa nombre, correo, contraseña y nombre comercial.');
      return;
    }
    if (!this.#locationCatalog.isComplete(this.location)) {
      this.locationError.set(
        this.location.country === 'CL' ? 'Selecciona región y comuna.' : 'Selecciona departamento y municipio.'
      );
      return;
    }
    if (!this.payload.addressLine.trim()) {
      this.locationError.set('Escribe la dirección puntual del comercio.');
      return;
    }
    if (this.payload.addressLine.trim() && (this.payload.latitude === null || this.payload.longitude === null)) {
      await this.geocodeAddress();
    }
    this.loading.set(true);
    this.#service.createOwnerRequest(this.ownerRequest()).subscribe({
      next: response => {
        this.loading.set(false);
        if (response.status === false || response.success === false) {
          this.#alerts.displayError(response.msg ?? response.message ?? 'No se pudo crear la cuenta.');
          return;
        }
        this.#alerts.displaySuccess('Cuenta creada. Ya puedes iniciar sesión y completar el comercio.');
        this.#router.navigate(['/login']);
      },
      error: error => {
        this.loading.set(false);
        this.#alerts.displayError(this.#errors.getErrorMessage(error));
      },
    });
  }

  async geocodeAddress(): Promise<void> {
    const address = this.payload.addressLine.trim();
    if (!address || !this.location.city) {
      this.geocodeMessage.set('Completa dirección y selecciona ciudad/comuna para calcular la ubicación.');
      return;
    }

    this.geocoding.set(true);
    this.geocodeMessage.set('Buscando ubicación...');
    const countryName = this.#locationCatalog.getCountryName(this.location.country);
    const query = [address, this.location.city, this.location.state, countryName].filter(Boolean).join(', ');

    try {
      const params = new URLSearchParams({
        format: 'jsonv2',
        q: query,
        limit: '1',
        countrycodes: this.location.country.toLowerCase(),
      });
      const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      const results = await response.json() as Array<{ lat?: string; lon?: string; display_name?: string }>;
      const first = results[0];
      if (!first?.lat || !first?.lon) {
        this.payload.latitude = null;
        this.payload.longitude = null;
        this.geocodeMessage.set('No pude encontrar coordenadas para esa dirección.');
        return;
      }
      this.payload.latitude = Number(first.lat);
      this.payload.longitude = Number(first.lon);
      this.geocodeMessage.set(`Ubicación detectada: ${first.display_name ?? query}`);
    } catch {
      this.payload.latitude = null;
      this.payload.longitude = null;
      this.geocodeMessage.set('No se pudo calcular la ubicación. Puedes continuar y completarla luego.');
    } finally {
      this.geocoding.set(false);
    }
  }

  onLocationChange(next: LocationFields): void {
    this.location = next;
    this.payload.latitude = null;
    this.payload.longitude = null;
    this.geocodeMessage.set('');
    this.locationError.set('');
  }

  private ownerRequest() {
    return {
      name: this.payload.name.trim(),
      lastname: this.payload.lastname.trim() || undefined,
      email: this.payload.email.trim(),
      phone: this.payload.phone.trim() || undefined,
      password: this.payload.password,
      businessName: this.payload.businessName.trim(),
      businessDescription: this.payload.businessDescription.trim() || undefined,
      businessCategory: this.payload.businessCategory || undefined,
      businessPhone: this.payload.businessPhone.trim() || this.payload.phone.trim() || undefined,
      businessAddress: this.payload.addressLine.trim() || undefined,
      addressLine: this.payload.addressLine.trim(),
      ...this.#locationCatalog.toRegistrationApi(this.location),
      latitude: this.payload.latitude ?? undefined,
      longitude: this.payload.longitude ?? undefined,
    };
  }
}
