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
import { GeocodingService } from '../../../shared/locations/geocoding.service';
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
  #geocoding = inject(GeocodingService);

  loading = signal(false);
  geocoding = signal(false);
  geocodeMessage = signal('');
  locationError = signal('');
  readonly categoryGroups = this.#categoryService.categoryGroups;

  location: LocationFields = { country: '', state: '', city: '' };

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
    taxId: '',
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
    if (!this.location.country) {
      this.locationError.set('Selecciona el país del comercio.');
      return;
    }
    const taxError = this.validateTaxId(this.payload.taxId, this.location.country);
    if (taxError) {
      this.#alerts.displayError(taxError);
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
    const result = await this.#geocoding.searchAddress({
      addressLine: address,
      city: this.location.city,
      state: this.location.state,
      countryCode: this.location.country,
      countryName: this.#locationCatalog.getCountryName(this.location.country),
    });

    if (!result) {
      this.payload.latitude = null;
      this.payload.longitude = null;
      this.geocodeMessage.set('No encontré coordenadas para esa dirección. Revisa región, comuna y dirección puntual.');
      this.geocoding.set(false);
      return;
    }

    this.payload.latitude = result.latitude;
    this.payload.longitude = result.longitude;
    this.geocodeMessage.set(`Ubicación detectada: ${result.displayName}`);
    this.geocoding.set(false);
  }

  onLocationChange(next: LocationFields): void {
    this.location = next;
    this.payload.latitude = null;
    this.payload.longitude = null;
    this.geocodeMessage.set('');
    this.locationError.set('');
  }

  onCountryChange(): void {
    this.location = { country: this.location.country, state: '', city: '' };
    this.payload.latitude = null;
    this.payload.longitude = null;
    this.payload.taxId = '';
    this.geocodeMessage.set('');
    this.locationError.set('');
  }

  taxIdLabel(): string {
    return this.location.country === 'CL' ? 'RUT de la empresa *' : 'NIT / numero tributario *';
  }

  taxIdPlaceholder(): string {
    return this.location.country === 'CL' ? '12345678-5' : '900123456-1';
  }

  private validateTaxId(raw: string, countryCode: string): string | null {
    const value = String(raw ?? '').trim();
    if (!value) {
      return countryCode === 'CL'
        ? 'Ingresa el RUT de la empresa.'
        : 'Ingresa el NIT o numero tributario de la empresa.';
    }
    const compact = value.replace(/[.\s]/g, '');
    if (countryCode === 'CL') {
      return /^\d{7,8}-[\dkK]$/i.test(compact)
        ? null
        : 'RUT invalido. Usa el formato 12345678-5.';
    }
    return /^\d{6,12}(-\d)?$/.test(compact)
      ? null
      : 'NIT invalido. Usa el formato 900123456-1.';
  }

  private ownerRequest() {
    const taxId = this.payload.taxId.trim().toUpperCase();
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
      taxId,
      numeroTributario: taxId,
      rut: this.location.country === 'CL' ? taxId : undefined,
      nit: this.location.country === 'CO' ? taxId : undefined,
      ...this.#locationCatalog.toRegistrationApi(this.location),
      latitude: this.payload.latitude ?? undefined,
      longitude: this.payload.longitude ?? undefined,
    };
  }
}
