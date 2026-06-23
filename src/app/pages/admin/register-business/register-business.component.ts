import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessRegistrationService } from '../../../core/admin-api/business-registration.service';
import { AlertService } from '../../../services/alert.service';
import { LOCATIONS } from '../../../shared/data/locations/locations.data';
import { CountryLocation, StateLocation } from '../../../shared/data/locations/locations.models';
import { BusinessCategoryService } from '../../../services/business-category.service';

@Component({
  selector: 'app-register-business',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './register-business.component.html',
  styleUrl: './register-business.component.scss',
})
export class RegisterBusinessComponent implements OnInit {
  #service = inject(BusinessRegistrationService);
  #categoryService = inject(BusinessCategoryService);
  #errors = inject(ApiErrorService);
  #alerts = inject(AlertService);
  #router = inject(Router);

  loading = signal(false);
  geocoding = signal(false);
  geocodeMessage = signal('');
  locationError = signal('');
  readonly countries = LOCATIONS;
  readonly categories = this.#categoryService.categories;
  stateSearch = '';
  citySearch = '';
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
    countryCode: 'CO',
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
    if (!this.selectedState() || !this.selectedCity()) {
      this.locationError.set(this.payload.countryCode === 'CL' ? 'Selecciona región y comuna.' : 'Selecciona departamento y municipio.');
      return;
    }
    if (!this.payload.addressLine.trim()) {
      this.locationError.set('Escribe la dirección puntual del comercio.');
      return;
    }
    if (this.payload.addressLine.trim() && this.selectedCity() && (this.payload.latitude === null || this.payload.longitude === null)) {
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
    const city = this.selectedCity();
    if (!address || !city) {
      this.geocodeMessage.set('Completa dirección y selecciona ciudad/comuna para calcular la ubicación.');
      return;
    }

    this.geocoding.set(true);
    this.geocodeMessage.set('Buscando ubicación...');
    const country = this.selectedCountry()?.name ?? (this.payload.countryCode === 'CL' ? 'Chile' : 'Colombia');
    const query = [address, city, this.selectedState()?.name, country].filter(Boolean).join(', ');

    try {
      const params = new URLSearchParams({
        format: 'jsonv2',
        q: query,
        limit: '1',
        countrycodes: this.payload.countryCode.toLowerCase(),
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

  private ownerRequest() {
    const country = this.selectedCountry();
    const state = this.selectedState();
    const city = this.selectedCity();
    const cityCode = this.codeFrom(city);
    const isChile = this.payload.countryCode === 'CL';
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
      city: city || undefined,
      countryCode: this.payload.countryCode,
      countryName: country?.name,
      addressLine: this.payload.addressLine.trim(),
      ...(isChile
        ? {
          regionCode: state?.code,
          regionName: state?.name,
          communeCode: cityCode,
          communeName: city,
        }
        : {
          departmentCode: state?.code,
          departmentName: state?.name,
          cityCode,
          cityName: city,
        }),
      latitude: this.payload.latitude ?? undefined,
      longitude: this.payload.longitude ?? undefined,
    };
  }

  selectedCountry(): CountryLocation | undefined {
    return this.countries.find(country => country.code === this.payload.countryCode);
  }

  selectedState(): StateLocation | undefined {
    const search = this.normalize(this.stateSearch);
    return this.selectedCountry()?.states.find(state => this.normalize(state.name) === search || this.normalize(state.code ?? '') === search);
  }

  selectedCity(): string {
    const search = this.normalize(this.citySearch);
    return this.selectedState()?.cities.find(city => this.normalize(city) === search) ?? '';
  }

  onCountryChange(): void {
    this.stateSearch = '';
    this.citySearch = '';
    this.payload.latitude = null;
    this.payload.longitude = null;
    this.geocodeMessage.set('');
    this.locationError.set('');
  }

  onStateChange(): void {
    this.citySearch = '';
    this.payload.latitude = null;
    this.payload.longitude = null;
    this.geocodeMessage.set('');
    this.locationError.set('');
  }

  onCityChange(): void {
    this.payload.latitude = null;
    this.payload.longitude = null;
    this.geocodeMessage.set('');
    this.locationError.set('');
  }

  stateLabel(): string {
    return this.payload.countryCode === 'CL' ? 'Región' : 'Departamento';
  }

  cityLabel(): string {
    return this.payload.countryCode === 'CL' ? 'Comuna / ciudad' : 'Municipio / ciudad';
  }

  private normalize(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  private codeFrom(value: string): string | undefined {
    const code = this.normalize(value).replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    return code || undefined;
  }
}
