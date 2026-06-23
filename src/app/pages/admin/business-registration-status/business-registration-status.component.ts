import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnInit, Output, inject, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessRegistrationStatusResponse } from '../../../core/admin-api/business-registration.models';
import { BusinessRegistrationService } from '../../../core/admin-api/business-registration.service';
import { AlertService } from '../../../services/alert.service';
import { BusinessCategoryService } from '../../../services/business-category.service';
import { LOCATIONS } from '../../../shared/data/locations/locations.data';
import { CountryLocation, StateLocation } from '../../../shared/data/locations/locations.models';

@Component({
  selector: 'app-business-registration-status',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './business-registration-status.component.html',
  styleUrl: './business-registration-status.component.scss',
})
export class BusinessRegistrationStatusComponent implements OnChanges, OnInit {
  @Input() registration: BusinessRegistrationStatusResponse | null = null;
  @Output() changed = new EventEmitter<void>();

  #service = inject(BusinessRegistrationService);
  #categoryService = inject(BusinessCategoryService);
  #alerts = inject(AlertService);
  #errors = inject(ApiErrorService);
  #sanitizer = inject(DomSanitizer);

  step = signal(1);
  readonly categories = this.#categoryService.categories;
  loading = signal(false);
  mapLoading = signal(false);
  mapMessage = signal('');
  mapEmbedUrl = signal<SafeResourceUrl | null>(null);
  readonly countries: CountryLocation[] = LOCATIONS;
  documentPayload = { documentType: '', url: '', fileName: '', notes: '' };
  form: Record<string, unknown> = {
    pais: 'CO',
    countryName: 'Colombia',
    departmentCode: '',
    departmentName: '',
    cityCode: '',
    cityName: '',
    regionCode: '',
    regionName: '',
    communeCode: '',
    communeName: '',
    nombreComercial: '',
    razonSocial: '',
    businessDescription: '',
    categoriaId: null,
    direccion: '',
    ciudad: '',
    contacto: '',
    emailContacto: '',
    telefonoContacto: '',
    banco: '',
    tipoCuenta: '',
    numeroCuenta: '',
    titular: '',
    documentoTitular: '',
    marketplace: true,
    delivery: false,
    publicidad: false,
    giftCard: false,
    pagoPorPin: false,
    pagoPorMi: false,
    eventos: false,
    cobrosInternacionales: false,
    pinAdministrador: '',
    pinSupervisor: '',
    pinCajero: '',
    twoFactorEnabled: false,
    dispositivosPermitidos: '',
    latitude: null,
    longitude: null,
  };

  ngOnInit(): void {
    this.#categoryService.load().subscribe();
  }

  ngOnChanges(): void {
    const registration = this.registration;
    if (!registration) return;
    this.form = { ...this.form, ...this.registrationToForm(registration) };
    this.refreshMapFromCoordinates();
  }

  status(): string {
    return String(this.registration?.statusName ?? 'Draft');
  }

  canEdit(): boolean {
    return !['Active', 'Suspended', 'InReview'].includes(this.status());
  }

  async save(): Promise<void> {
    const id = this.registration?.id ?? this.registration?.businessId;
    if (!id || !this.canEdit()) return;
    if (this.step() === 8 && this.locationReadyForSearch() && !this.hasCoordinates()) {
      await this.searchAddressOnMap(false);
      if (!this.hasCoordinates()) {
        this.#alerts.displayError('No pude calcular la ubicacion. Revisa la direccion y busca en el mapa antes de guardar.');
        return;
      }
    }
    this.loading.set(true);
    const payload = {
      nombreComercial: this.text('nombreComercial'),
      razonSocial: this.text('razonSocial'),
      businessDescription: this.text('businessDescription'),
      descripcionNegocio: this.text('businessDescription'),
      categoriaId: this.numberOrNull(this.form['categoriaId']),
      direccion: this.text('direccion'),
      ciudad: this.selectedCityName() || this.text('ciudad'),
      pais: this.text('pais'),
      countryCode: this.text('pais'),
      countryName: this.selectedCountry()?.name ?? this.text('countryName'),
      addressLine: this.text('direccion'),
      contacto: this.text('contacto'),
      emailContacto: this.text('emailContacto'),
      telefonoContacto: this.text('telefonoContacto'),
      latitude: this.numberOrNull(this.form['latitude']),
      longitude: this.numberOrNull(this.form['longitude']),
      ...this.normalizedLocationPayload(),
      bankAccount: {
        banco: this.text('banco'),
        tipoCuenta: this.text('tipoCuenta'),
        numeroCuenta: this.text('numeroCuenta'),
        titular: this.text('titular'),
        documentoTitular: this.text('documentoTitular'),
      },
      services: {
        marketplace: this.form['marketplace'] === true,
        delivery: this.form['delivery'] === true,
        publicidad: this.form['publicidad'] === true,
        giftCard: this.form['giftCard'] === true,
        pagoPorPin: this.form['pagoPorPin'] === true,
        pagoPorMi: this.form['pagoPorMi'] === true,
        eventos: this.form['eventos'] === true,
        cobrosInternacionales: this.form['cobrosInternacionales'] === true,
      },
      security: {
        pinAdministrador: this.text('pinAdministrador'),
        pinSupervisor: this.text('pinSupervisor'),
        pinCajero: this.text('pinCajero'),
        twoFactorEnabled: this.form['twoFactorEnabled'] === true,
        dispositivosPermitidos: this.text('dispositivosPermitidos')
          ? this.text('dispositivosPermitidos').split(',').map(item => item.trim()).filter(Boolean)
          : [],
      },
    };
    this.#service.update(id, payload).subscribe({
      next: response => {
        this.loading.set(false);
        if (response.status === false) return this.#alerts.displayError(response.msg ?? 'No se pudo guardar.');
        this.#alerts.displaySuccess('Registro actualizado.');
        this.changed.emit();
      },
      error: error => {
        this.loading.set(false);
        this.#alerts.displayError(this.#errors.getErrorMessage(error));
      },
    });
  }

  addDocument(): void {
    const id = this.registration?.id ?? this.registration?.businessId;
    if (!id || !this.documentPayload.documentType) return;
    this.loading.set(true);
    this.#service.addDocument(id, this.documentPayload).subscribe({
      next: response => {
        this.loading.set(false);
        if (response.status === false) return this.#alerts.displayError(response.msg ?? 'No se pudo registrar el documento.');
        this.#alerts.displaySuccess('Documento registrado.');
        this.documentPayload = { documentType: '', url: '', fileName: '', notes: '' };
        this.changed.emit();
      },
      error: error => {
        this.loading.set(false);
        this.#alerts.displayError(this.#errors.getErrorMessage(error));
      },
    });
  }

  submit(force = false): void {
    const id = this.registration?.id ?? this.registration?.businessId;
    if (!id) return;
    this.loading.set(true);
    this.#service.submit(id, force).subscribe({
      next: response => {
        this.loading.set(false);
        if (response.status === false) return this.#alerts.displayError(response.msg ?? 'No se pudo enviar a revision.');
        this.#alerts.displaySuccess('Comercio enviado a revision.');
        this.changed.emit();
      },
      error: error => {
        this.loading.set(false);
        this.#alerts.displayError(this.#errors.getErrorMessage(error));
      },
    });
  }

  private registrationToForm(registration: BusinessRegistrationStatusResponse): Record<string, unknown> {
    const bank = (registration['bankAccount'] ?? {}) as Record<string, unknown>;
    const services = (registration['services'] ?? {}) as Record<string, unknown>;
    const security = (registration['security'] ?? {}) as Record<string, unknown>;
    const devices = security['dispositivosPermitidos'] ?? security['allowedDevices'];
    const countryCode = String(registration['pais'] ?? registration['countryCode'] ?? registration['country'] ?? 'CO');
    const country = this.countries.find(item => item.code === countryCode);
    const savedStateName = String(
      registration['departmentName'] ??
      registration['stateName'] ??
      registration['regionName'] ??
      ''
    );
    const savedCityName = String(
      registration['cityName'] ??
      registration['communeName'] ??
      registration['ciudad'] ??
      registration['city'] ??
      ''
    );
    const state = this.findState(country, savedStateName);
    const city = this.findCity(state, savedCityName);
    return {
      pais: countryCode,
      countryName: country?.name ?? registration['countryName'] ?? '',
      departmentCode: countryCode === 'CO' ? state?.code ?? registration['departmentCode'] ?? '' : '',
      departmentName: countryCode === 'CO' ? state?.name ?? savedStateName : '',
      cityCode: countryCode === 'CO' ? this.codeFrom(city || savedCityName) ?? registration['cityCode'] ?? '' : '',
      cityName: countryCode === 'CO' ? city || savedCityName : '',
      regionCode: countryCode === 'CL' ? state?.code ?? registration['regionCode'] ?? '' : '',
      regionName: countryCode === 'CL' ? state?.name ?? savedStateName : '',
      communeCode: countryCode === 'CL' ? this.codeFrom(city || savedCityName) ?? registration['communeCode'] ?? '' : '',
      communeName: countryCode === 'CL' ? city || savedCityName : '',
      nombreComercial: registration['nombreComercial'] ?? registration['businessName'] ?? registration['commercialName'] ?? '',
      razonSocial: registration['razonSocial'] ?? registration['legalName'] ?? '',
      businessDescription: registration['businessDescription'] ?? registration['description'] ?? '',
      categoriaId: registration['categoriaId'] ?? registration['businessCategory'] ?? registration['categoryId'] ?? null,
      direccion: registration['direccion'] ?? registration['businessAddress'] ?? registration['address'] ?? '',
      ciudad: registration['ciudad'] ?? registration['city'] ?? '',
      contacto: registration['contacto'] ?? registration['contactName'] ?? registration['fullName'] ?? registration['name'] ?? '',
      emailContacto: registration['emailContacto'] ?? registration['contactEmail'] ?? registration['email'] ?? '',
      telefonoContacto: registration['telefonoContacto'] ?? registration['contactPhone'] ?? registration['businessPhone'] ?? registration['phone'] ?? '',
      latitude: registration['latitude'] ?? null,
      longitude: registration['longitude'] ?? null,
      banco: bank['banco'] ?? bank['bankName'] ?? '',
      tipoCuenta: bank['tipoCuenta'] ?? bank['bankAccountType'] ?? '',
      numeroCuenta: bank['numeroCuenta'] ?? bank['bankAccountNumber'] ?? '',
      titular: bank['titular'] ?? bank['bankAccountHolder'] ?? '',
      documentoTitular: bank['documentoTitular'] ?? bank['bankAccountHolderDocument'] ?? '',
      marketplace: services['marketplace'] ?? true,
      delivery: services['delivery'] ?? false,
      publicidad: services['publicidad'] ?? services['advertising'] ?? false,
      giftCard: services['giftCard'] ?? false,
      pagoPorPin: services['pagoPorPin'] ?? services['pinPayment'] ?? false,
      pagoPorMi: services['pagoPorMi'] ?? services['miPayment'] ?? false,
      eventos: services['eventos'] ?? services['events'] ?? false,
      cobrosInternacionales: services['cobrosInternacionales'] ?? services['internationalCharges'] ?? false,
      pinAdministrador: security['pinAdministrador'] ?? security['adminPin'] ?? '',
      pinSupervisor: security['pinSupervisor'] ?? security['supervisorPin'] ?? '',
      pinCajero: security['pinCajero'] ?? security['cashierPin'] ?? '',
      twoFactorEnabled: security['twoFactorEnabled'] ?? false,
      dispositivosPermitidos: Array.isArray(devices) ? devices.join(', ') : devices ?? '',
    };
  }

  selectedCountry(): CountryLocation | undefined {
    return this.countries.find(country => country.code === this.text('pais'));
  }

  selectedState(): StateLocation | undefined {
    const key = this.text(this.isChile() ? 'regionName' : 'departmentName');
    return this.findState(this.selectedCountry(), key);
  }

  selectedCityName(): string {
    const key = this.text(this.isChile() ? 'communeName' : 'cityName');
    return this.findCity(this.selectedState(), key) || key;
  }

  onCountryChange(): void {
    this.form['countryName'] = this.selectedCountry()?.name ?? '';
    this.form['departmentCode'] = '';
    this.form['departmentName'] = '';
    this.form['cityCode'] = '';
    this.form['cityName'] = '';
    this.form['regionCode'] = '';
    this.form['regionName'] = '';
    this.form['communeCode'] = '';
    this.form['communeName'] = '';
    this.form['ciudad'] = '';
    this.form['latitude'] = null;
    this.form['longitude'] = null;
    this.mapEmbedUrl.set(null);
    this.mapMessage.set('');
  }

  onStateChange(): void {
    const state = this.selectedState();
    if (this.isChile()) {
      this.form['regionCode'] = state?.code ?? '';
      this.form['regionName'] = state?.name ?? this.text('regionName');
      this.form['communeCode'] = '';
      this.form['communeName'] = '';
    } else {
      this.form['departmentCode'] = state?.code ?? '';
      this.form['departmentName'] = state?.name ?? this.text('departmentName');
      this.form['cityCode'] = '';
      this.form['cityName'] = '';
    }
    this.form['ciudad'] = '';
    this.form['latitude'] = null;
    this.form['longitude'] = null;
    this.mapEmbedUrl.set(null);
    this.mapMessage.set('');
  }

  onCityChange(): void {
    const city = this.selectedCityName();
    if (this.isChile()) {
      this.form['communeCode'] = this.codeFrom(city) ?? '';
      this.form['communeName'] = city;
    } else {
      this.form['cityCode'] = this.codeFrom(city) ?? '';
      this.form['cityName'] = city;
    }
    this.form['ciudad'] = city;
    this.form['latitude'] = null;
    this.form['longitude'] = null;
    this.mapEmbedUrl.set(null);
    this.mapMessage.set('');
  }

  stateLabel(): string {
    return this.isChile() ? 'Región' : 'Departamento';
  }

  cityLabel(): string {
    return this.isChile() ? 'Comuna / ciudad' : 'Municipio / ciudad';
  }

  async searchAddressOnMap(showErrors = true): Promise<void> {
    if (!this.locationReadyForSearch()) {
      if (showErrors) this.mapMessage.set('Selecciona departamento/region, ciudad/comuna y escribe la direccion puntual.');
      return;
    }

    this.mapLoading.set(true);
    this.mapMessage.set('Buscando ubicacion...');
    const query = [
      this.text('direccion'),
      this.selectedCityName(),
      this.selectedState()?.name,
      this.selectedCountry()?.name,
    ].filter(Boolean).join(', ');

    try {
      const params = new URLSearchParams({
        format: 'jsonv2',
        q: query,
        limit: '1',
        countrycodes: this.text('pais').toLowerCase(),
      });
      const response = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      const results = await response.json() as Array<{ lat?: string; lon?: string; display_name?: string }>;
      const first = results[0];
      if (!first?.lat || !first?.lon) {
        this.form['latitude'] = null;
        this.form['longitude'] = null;
        this.mapEmbedUrl.set(null);
        this.mapMessage.set('No encontre esa direccion. Ajusta la direccion puntual y vuelve a buscar.');
        return;
      }
      this.setCoordinates(Number(first.lat), Number(first.lon));
      this.mapMessage.set(`Ubicacion detectada: ${first.display_name ?? query}`);
    } catch {
      this.form['latitude'] = null;
      this.form['longitude'] = null;
      this.mapEmbedUrl.set(null);
      this.mapMessage.set('No se pudo consultar el mapa. Intenta de nuevo en unos segundos.');
    } finally {
      this.mapLoading.set(false);
    }
  }

  private text(key: string): string {
    return String(this.form[key] ?? '').trim();
  }

  private numberOrNull(value: unknown): number | null {
    if (value === undefined || value === null || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private locationReadyForSearch(): boolean {
    return !!this.text('direccion') && !!this.selectedState() && !!this.selectedCityName() && !!this.selectedCountry();
  }

  private hasCoordinates(): boolean {
    return this.numberOrNull(this.form['latitude']) !== null && this.numberOrNull(this.form['longitude']) !== null;
  }

  private refreshMapFromCoordinates(): void {
    const lat = this.numberOrNull(this.form['latitude']);
    const lng = this.numberOrNull(this.form['longitude']);
    if (lat === null || lng === null) return;
    this.mapEmbedUrl.set(this.buildMapEmbedUrl(lat, lng));
  }

  private setCoordinates(lat: number, lng: number): void {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    this.form['latitude'] = Number(lat.toFixed(6));
    this.form['longitude'] = Number(lng.toFixed(6));
    this.mapEmbedUrl.set(this.buildMapEmbedUrl(lat, lng));
  }

  private buildMapEmbedUrl(lat: number, lng: number): SafeResourceUrl {
    const delta = 0.012;
    const bbox = [
      (lng - delta).toFixed(6),
      (lat - delta).toFixed(6),
      (lng + delta).toFixed(6),
      (lat + delta).toFixed(6),
    ].join(',');
    return this.#sanitizer.bypassSecurityTrustResourceUrl(
      `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(6)},${lng.toFixed(6)}`
    );
  }

  private isChile(): boolean {
    return this.text('pais') === 'CL';
  }

  private normalizedLocationPayload(): Record<string, string | undefined> {
    const country = this.selectedCountry();
    const state = this.selectedState();
    const city = this.selectedCityName();
    if (this.isChile()) {
      return {
        regionCode: (state?.code ?? this.text('regionCode')) || undefined,
        regionName: (state?.name ?? this.text('regionName')) || undefined,
        communeCode: (this.codeFrom(city) ?? this.text('communeCode')) || undefined,
        communeName: city || undefined,
      };
    }
    return {
      departmentCode: (state?.code ?? this.text('departmentCode')) || undefined,
      departmentName: (state?.name ?? this.text('departmentName')) || undefined,
      cityCode: (this.codeFrom(city) ?? this.text('cityCode')) || undefined,
      cityName: city || undefined,
    };
  }

  private findState(country: CountryLocation | undefined, value: string): StateLocation | undefined {
    const search = this.normalize(value);
    return country?.states.find(state => this.normalize(state.name) === search || this.normalize(state.code ?? '') === search);
  }

  private findCity(state: StateLocation | undefined, value: string): string {
    const search = this.normalize(value);
    return state?.cities.find(city => this.normalize(city) === search) ?? '';
  }

  private normalize(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  private codeFrom(value: string): string | undefined {
    const code = this.normalize(value).replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    return code || undefined;
  }
}
