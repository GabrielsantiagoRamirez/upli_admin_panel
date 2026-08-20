import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, OnInit, Output, inject, signal } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessRegistrationStatusResponse } from '../../../core/admin-api/business-registration.models';
import { BusinessRegistrationService } from '../../../core/admin-api/business-registration.service';
import { AlertService } from '../../../services/alert.service';
import { BusinessCategoryService } from '../../../services/business-category.service';
import { LocationCatalogService } from '../../../shared/locations/location-catalog.service';
import { LocationSelectorComponent } from '../../../shared/locations/location-selector/location-selector.component';
import { LocationFields } from '../../../shared/locations/location-value.models';
import { GeocodingService } from '../../../shared/locations/geocoding.service';
import { BusinessDocumentService } from '../../../core/admin-api/business-document.service';
import { AdminBusinessesService } from '../../../core/admin-api/admin-businesses.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { accountTypesForCountry, banksForCountry } from '../../../shared/data/banks.data';
import {
  documentTypeLabel,
  isPdfFile,
  requiredDocumentsForCountry,
} from '../../../shared/data/business-registration-requirements';
import {
  extractRegistrationDocuments,
  uploadedDocumentTypes,
} from '../../../shared/registration/registration-documents.util';

@Component({
  selector: 'app-business-registration-status',
  standalone: true,
  imports: [CommonModule, FormsModule, LocationSelectorComponent],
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
  #locationCatalog = inject(LocationCatalogService);
  #geocoding = inject(GeocodingService);
  #documents = inject(BusinessDocumentService);
  #businesses = inject(AdminBusinessesService);
  #businessContext = inject(BusinessContextService);

  step = signal(1);
  readonly stepLabels = [
    'País',
    'Datos',
    'Documentos',
    'Banco',
    'Servicios',
    'Seguridad',
    'Enviar',
    'Ubicación',
  ];
  readonly categoryGroups = this.#categoryService.categoryGroups;
  loading = signal(false);
  mapLoading = signal(false);
  mapMessage = signal('');
  documentUploadMessage = signal('');
  holderDocumentMessage = signal('');
  submitValidationMessage = signal('');
  showSubmitValidation = signal(false);
  holderDocumentUrl = '';
  generatedCommerceId = signal('');
  businessLocationPrefilled = false;
  mapEmbedUrl = signal<SafeResourceUrl | null>(null);
  location: LocationFields = { country: 'CO', state: '', city: '' };
  documentPayload = { documentType: '', url: '', fileName: '', notes: '' };
  showAdminPin = true;
  showSupervisorPin = true;
  showCashierPin = true;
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
    numeroTributario: '',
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
    delivery: true,
    publicidad: true,
    giftCard: true,
    pagoPorPin: true,
    pagoPorMi: true,
    eventos: true,
    cobrosInternacionales: true,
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
    this.holderDocumentUrl = this.sanitizeHolderDocument(this.form['documentoTitular']);
    this.location = this.#locationCatalog.fromApiRecord({
      countryCode: String(this.form['pais'] ?? this.form['countryCode'] ?? ''),
      country: String(this.form['countryName'] ?? ''),
      state: String(this.form['regionName'] ?? this.form['departmentName'] ?? this.form['state'] ?? ''),
      city: String(this.form['communeName'] ?? this.form['cityName'] ?? this.form['ciudad'] ?? this.form['city'] ?? ''),
    });
    if (!this.location.country) this.location.country = 'CO';
    this.generatedCommerceId.set(String(registration.ciervoId ?? '').trim());
    this.refreshMapFromCoordinates();
    this.prefillLocationFromBusiness();
  }

  stepLabel(stepNumber: number): string {
    return this.stepLabels[stepNumber - 1] ?? `Paso ${stepNumber}`;
  }

  commerceDisplayId(): string {
    const fromRegistration = String(this.registration?.ciervoId ?? '').trim();
    if (fromRegistration) return fromRegistration;
    const generated = this.generatedCommerceId().trim();
    if (generated) return generated;
    const businessId = this.registration?.businessId ?? this.registration?.id;
    if (businessId) return `COM-${businessId}`;
    return 'Se generara al guardar este paso';
  }

  documentUrlForType(documentType: string): string {
    const uploaded = this.uploadedDocuments().find(doc => doc.documentType === documentType);
    if (uploaded?.url) return uploaded.url;
    if (documentType === 'documentoTitular') return this.holderDocumentUrl;
    return '';
  }

  isDocumentUploaded(documentType: string): boolean {
    return !!this.documentUrlForType(documentType);
  }

  validationChecklist(): Array<{ step: number; label: string; ok: boolean; detail?: string }> {
    const items: Array<{ step: number; label: string; ok: boolean; detail?: string }> = [
      { step: 1, label: 'País del comercio', ok: !!this.text('pais') },
      { step: 2, label: 'Nombre comercial', ok: !!this.text('nombreComercial') },
      { step: 2, label: 'Razón social', ok: !!this.text('razonSocial') },
      { step: 2, label: 'RUT / NIT', ok: !!this.text('numeroTributario') },
      { step: 2, label: 'Categoría', ok: this.numberOrNull(this.form['categoriaId']) !== null },
      { step: 2, label: 'Contacto y correo', ok: !!this.text('contacto') && !!this.text('emailContacto') },
      { step: 2, label: 'Teléfono del comercio', ok: !!this.text('telefonoContacto') },
      { step: 4, label: 'Cuenta bancaria completa', ok: !!this.text('banco') && !!this.text('tipoCuenta') && !!this.text('numeroCuenta') && !!this.text('titular') },
      { step: 4, label: 'Documento del titular (PDF)', ok: this.isDocumentUploaded('documentoTitular') || !!this.holderDocumentUrl },
      { step: 6, label: 'PIN de cajero', ok: !!this.text('pinCajero') },
      { step: 8, label: 'Ubicación en mapa', ok: this.locationReadyForSearch() && this.hasCoordinates() },
    ];

    for (const doc of this.pendingRequiredDocuments()) {
      if (doc === 'documentoTitular') continue;
      items.push({
        step: 3,
        label: this.documentLabel(doc),
        ok: this.isDocumentUploaded(doc),
        detail: 'Documento PDF pendiente',
      });
    }

    for (const field of this.registration?.missingFields ?? []) {
      items.push({ step: 2, label: field, ok: false, detail: 'Campo reportado por el backend' });
    }

    return items;
  }

  pendingValidationItems() {
    return this.validationChecklist().filter(item => !item.ok);
  }

  goToStep(stepNumber: number): void {
    this.step.set(stepNumber);
    this.showSubmitValidation.set(false);
  }

  triggerDocumentUpload(documentType: string, input: HTMLInputElement): void {
    if (!this.canEdit()) {
      this.#alerts.displayError('Este registro ya no admite cambios.');
      return;
    }
    if (!this.registration?.id && !this.registration?.businessId) {
      this.#alerts.displayError('Guarda primero los datos del comercio (paso 2) antes de subir documentos.');
      this.step.set(2);
      return;
    }
    input.click();
  }

  status(): string {
    return String(this.registration?.statusName ?? 'Draft');
  }

  needsOwnerAction(): boolean {
    const status = this.status().toLowerCase();
    return ['needschanges', 'rejected', 'pendingdocuments'].includes(status);
  }

  documentLabel(documentType: string): string {
    return documentTypeLabel(documentType);
  }

  requiredDocuments(): string[] {
    return requiredDocumentsForCountry(String(this.form['pais'] ?? this.location.country ?? 'CO'));
  }

  uploadedDocuments() {
    return extractRegistrationDocuments(this.registration);
  }

  pendingRequiredDocuments(): string[] {
    const uploaded = new Set(uploadedDocumentTypes(this.registration));
    if (this.holderDocumentUrl) uploaded.add('documentoTitular');
    return this.requiredDocuments().filter(type => !uploaded.has(type));
  }

  canEdit(): boolean {
    const status = this.status().toLowerCase();
    return ['draft', 'pendingdocuments', 'needschanges', 'rejected'].includes(status);
  }

  openDocument(url: string): void {
    try {
      this.#documents.open(url);
    } catch (error) {
      this.#alerts.displayError(error instanceof Error ? error.message : 'No se pudo abrir el PDF.');
    }
  }

  banksForCountry() {
    return banksForCountry(String(this.form['pais'] ?? this.location.country ?? 'CO'));
  }

  accountTypesForCountry() {
    return accountTypesForCountry(String(this.form['pais'] ?? this.location.country ?? 'CO'));
  }

  togglePinVisibility(field: 'admin' | 'supervisor' | 'cashier'): void {
    if (field === 'admin') this.showAdminPin = !this.showAdminPin;
    if (field === 'supervisor') this.showSupervisorPin = !this.showSupervisorPin;
    if (field === 'cashier') this.showCashierPin = !this.showCashierPin;
  }

  async onHolderDocumentSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      this.#alerts.displayError('El documento del titular debe ser un archivo PDF.');
      input.value = '';
      return;
    }

    const id = this.registration?.id ?? this.registration?.businessId;
    if (!id) {
      this.#alerts.displayError('Guarda primero los datos del comercio antes de subir el PDF del titular.');
      input.value = '';
      return;
    }

    this.loading.set(true);
    this.holderDocumentMessage.set('Subiendo PDF del titular...');
    try {
      const url = await this.#documents.uploadRegistrationDocument(
        id,
        file,
        'documentoTitular',
        this.registration?.businessId ?? null,
      );
      this.holderDocumentUrl = url;
      this.form['documentoTitular'] = url;
      this.holderDocumentMessage.set(`PDF cargado: ${file.name}. Pendiente de validacion SuperAdmin.`);
      this.showSubmitValidation.set(false);
      await new Promise<void>((resolve, reject) => {
        this.#service.addDocument(id, {
          documentType: 'documentoTitular',
          url,
          fileName: file.name,
          notes: 'Documento del titular bancario para validacion SuperAdmin',
        }).subscribe({
          next: () => resolve(),
          error: (error) => reject(error),
        });
      });
    } catch {
      this.holderDocumentUrl = '';
      this.form['documentoTitular'] = '';
      this.holderDocumentMessage.set('');
      this.#alerts.displayError('No se pudo subir el PDF del titular.');
    } finally {
      this.loading.set(false);
      input.value = '';
    }
  }

  async onRequiredDocumentSelected(documentType: string, event: Event): Promise<void> {
    this.documentPayload.documentType = documentType;
    await this.onDocumentFileSelected(event);
  }

  async onDocumentFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!isPdfFile(file)) {
      this.#alerts.displayError('Solo se permiten archivos PDF.');
      input.value = '';
      return;
    }

    if (!this.documentPayload.documentType) {
      this.#alerts.displayError('Selecciona el tipo de documento antes de subir el archivo.');
      input.value = '';
      return;
    }

    const id = this.registration?.id ?? this.registration?.businessId;
    if (!id) {
      this.#alerts.displayError('No encontramos el comercio en registro para adjuntar el documento.');
      input.value = '';
      return;
    }

    this.loading.set(true);
    this.documentUploadMessage.set('Subiendo archivo...');
    try {
      const url = await this.#documents.uploadRegistrationDocument(
        id,
        file,
        this.documentPayload.documentType,
        this.registration?.businessId ?? null,
      );
      this.documentPayload.url = url;
      this.documentPayload.fileName = file.name;
      this.documentUploadMessage.set(`PDF cargado: ${file.name}`);
      await new Promise<void>((resolve, reject) => {
        this.#service.addDocument(id, {
          documentType: this.documentPayload.documentType,
          url,
          fileName: file.name,
          notes: 'Documento PDF cargado por el dueno',
        }).subscribe({
          next: () => resolve(),
          error: (error) => reject(error),
        });
      });
      this.documentUploadMessage.set(`PDF cargado correctamente: ${this.documentLabel(this.documentPayload.documentType)}`);
      this.documentPayload = { documentType: '', url: '', fileName: '', notes: '' };
      this.showSubmitValidation.set(false);
      this.changed.emit();
    } catch {
      this.documentPayload.url = '';
      this.documentPayload.fileName = '';
      this.documentUploadMessage.set('');
      this.#alerts.displayError('No se pudo subir el PDF.');
    } finally {
      this.loading.set(false);
      input.value = '';
    }
  }

  async save(): Promise<void> {
    const id = this.registration?.id ?? this.registration?.businessId;
    if (!id || !this.canEdit()) return;
    if (this.step() === 6 && !String(this.registration?.ciervoId ?? '').trim()) {
      this.ensureGeneratedCommerceId();
    }
    if (this.step() === 8 && this.locationReadyForSearch() && !this.hasCoordinates()) {
      await this.searchAddressOnMap(false);
      if (!this.hasCoordinates()) {
        this.#alerts.displayError('No pude calcular la ubicacion. Revisa la direccion y busca en el mapa antes de guardar.');
        return;
      }
    }
    this.loading.set(true);
    const commerceId = this.ensureGeneratedCommerceId();
    const payload = {
      ciervoId: commerceId.startsWith('COM-') ? undefined : commerceId,
      nombreComercial: this.text('nombreComercial'),
      razonSocial: this.text('razonSocial'),
      businessDescription: this.text('businessDescription'),
      descripcionNegocio: this.text('businessDescription'),
      categoriaId: this.numberOrNull(this.form['categoriaId']),
      numeroTributario: this.text('numeroTributario'),
      taxId: this.text('numeroTributario'),
      rut: this.text('pais') === 'CL' ? this.text('numeroTributario') : undefined,
      nit: this.text('pais') === 'CO' ? this.text('numeroTributario') : undefined,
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
        documentoTitular: this.holderDocumentUrl || this.sanitizeHolderDocument(this.form['documentoTitular']),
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
        const saved = (response.value ?? response.data ?? null) as BusinessRegistrationStatusResponse | null;
        if (saved?.ciervoId) this.generatedCommerceId.set(String(saved.ciervoId));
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

    const pendingValidation = this.pendingValidationItems();
    if (!force && pendingValidation.length) {
      this.showSubmitValidation.set(true);
      this.submitValidationMessage.set(
        `Completa toda la documentacion y los datos antes de enviar. Faltan ${pendingValidation.length} requisito(s).`
      );
      this.#alerts.displayError(this.submitValidationMessage());
      this.step.set(7);
      return;
    }

    if (!force) {
      const pendingDocs = this.pendingRequiredDocuments();
      const pendingFields = this.registration?.missingFields ?? [];
      if (pendingDocs.length || pendingFields.length) {
        this.showSubmitValidation.set(true);
        this.submitValidationMessage.set(
          `Completa la documentacion antes de enviar. Faltan: ${[
            ...pendingDocs.map(type => this.documentLabel(type)),
            ...pendingFields,
          ].join(', ')}`
        );
        this.#alerts.displayError(this.submitValidationMessage());
        this.step.set(7);
        return;
      }
    }

    this.loading.set(true);
    this.#service.getRequirements(id).subscribe({
      next: response => {
        if (response.status === false && !force) {
          this.loading.set(false);
          this.#alerts.displayError(response.msg ?? 'No se pudieron validar los requisitos.');
          return;
        }

        const requirements = (response.value ?? response.data ?? {}) as BusinessRegistrationStatusResponse;
        const missingDocs = requirements.missingDocuments ?? this.registration?.missingDocuments ?? [];
        const missingFields = requirements.missingFields ?? this.registration?.missingFields ?? [];

        if (!force && (missingDocs.length || missingFields.length)) {
          this.loading.set(false);
          this.showSubmitValidation.set(true);
          this.submitValidationMessage.set(
            `Documentacion incompleta. Faltan: ${[...missingDocs, ...missingFields].join(', ')}`
          );
          this.#alerts.displayError(this.submitValidationMessage());
          this.step.set(7);
          return;
        }

        this.#service.submit(id, force).subscribe({
          next: submitResponse => {
            this.loading.set(false);
            if (submitResponse.status === false) {
              return this.#alerts.displayError(submitResponse.msg ?? 'No se pudo enviar a revision.');
            }
            this.#alerts.displaySuccess('Comercio enviado a revision del SuperAdmin.');
            this.changed.emit();
          },
          error: error => {
            this.loading.set(false);
            this.#alerts.displayError(this.#errors.getErrorMessage(error));
          },
        });
      },
      error: error => {
        if (force) {
          this.#service.submit(id, true).subscribe({
            next: submitResponse => {
              this.loading.set(false);
              if (submitResponse.status === false) {
                return this.#alerts.displayError(submitResponse.msg ?? 'No se pudo enviar a revision.');
              }
              this.#alerts.displaySuccess('Comercio enviado a revision.');
              this.changed.emit();
            },
            error: submitError => {
              this.loading.set(false);
              this.#alerts.displayError(this.#errors.getErrorMessage(submitError));
            },
          });
          return;
        }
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
    const countryCode = this.#locationCatalog.getCountryCode(
      String(registration['pais'] ?? registration['countryCode'] ?? registration['country'] ?? 'CO')
    ) || 'CO';
    const savedStateName = String(
      registration['departmentName'] ??
      registration['stateName'] ??
      registration['regionName'] ??
      registration['state'] ??
      ''
    );
    const savedCityName = String(
      registration['cityName'] ??
      registration['communeName'] ??
      registration['ciudad'] ??
      registration['city'] ??
      ''
    );
    const location: LocationFields = {
      country: countryCode,
      state: this.#locationCatalog.getState(countryCode, savedStateName)?.name ?? savedStateName,
      city: this.#locationCatalog.getCity(countryCode, savedStateName, savedCityName) || savedCityName,
    };
    const locationApi = this.#locationCatalog.toRegistrationApi(location);
    return {
      ...locationApi,
      nombreComercial: registration['nombreComercial'] ?? registration['businessName'] ?? registration['commercialName'] ?? '',
      razonSocial: registration['razonSocial'] ?? registration['legalName'] ?? '',
      businessDescription: registration['businessDescription'] ?? registration['description'] ?? '',
      categoriaId: registration['categoriaId'] ?? registration['businessCategory'] ?? registration['categoryId'] ?? null,
      numeroTributario: registration['numeroTributario'] ?? registration['taxId'] ?? registration['rut'] ?? registration['nit'] ?? '',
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
      documentoTitular: this.sanitizeHolderDocument(bank['documentoTitular'] ?? bank['bankAccountHolderDocument'] ?? bank['holderDocumentUrl']),
      marketplace: this.serviceFlag(services, 'marketplace'),
      delivery: this.serviceFlag(services, 'delivery'),
      publicidad: this.serviceFlag(services, 'publicidad', ['advertising']),
      giftCard: this.serviceFlag(services, 'giftCard'),
      pagoPorPin: this.serviceFlag(services, 'pagoPorPin', ['pinPayment']),
      pagoPorMi: this.serviceFlag(services, 'pagoPorMi', ['miPayment']),
      eventos: this.serviceFlag(services, 'eventos', ['events']),
      cobrosInternacionales: this.serviceFlag(services, 'cobrosInternacionales', ['internationalCharges']),
      pinAdministrador: security['pinAdministrador'] ?? security['adminPin'] ?? '',
      pinSupervisor: security['pinSupervisor'] ?? security['supervisorPin'] ?? '',
      pinCajero: security['pinCajero'] ?? security['cashierPin'] ?? '',
      twoFactorEnabled: security['twoFactorEnabled'] ?? false,
      dispositivosPermitidos: Array.isArray(devices) ? devices.join(', ') : devices ?? '',
    };
  }

  onLocationChange(next: LocationFields, resetCoordinates = true): void {
    this.location = next;
    Object.assign(this.form, this.#locationCatalog.toRegistrationApi(next));
    if (resetCoordinates) {
      this.form['latitude'] = null;
      this.form['longitude'] = null;
      this.mapEmbedUrl.set(null);
      this.mapMessage.set('');
    }
  }

  selectedCountry() {
    return this.#locationCatalog.getCountry(this.location.country);
  }

  selectedState() {
    return this.#locationCatalog.getState(this.location.country, this.location.state);
  }

  selectedCityName(): string {
    return this.#locationCatalog.getCity(this.location.country, this.location.state, this.location.city) || this.location.city;
  }

  onCountryChange(): void {
    const country = String(this.form['pais'] ?? 'CO');
    this.onLocationChange(this.#locationCatalog.resetDependentFields('country', { ...this.location, country }));
    this.form['banco'] = '';
    this.form['tipoCuenta'] = '';
  }

  onStateChange(): void {
    this.onLocationChange(this.#locationCatalog.resetDependentFields('state', this.location));
  }

  onCityChange(): void {
    this.onLocationChange({ ...this.location });
  }

  stateLabel(): string {
    return this.#locationCatalog.getStateLabel(this.location.country);
  }

  cityLabel(): string {
    return this.#locationCatalog.getCityLabel(this.location.country);
  }

  async searchAddressOnMap(showErrors = true): Promise<void> {
    if (!this.locationReadyForSearch()) {
      if (showErrors) {
        this.mapMessage.set('Primero selecciona país, departamento/región, ciudad/comuna y escribe la dirección puntual.');
        this.#alerts.displayError('Completa país, región, ciudad y dirección antes de buscar en el mapa.');
      }
      return;
    }

    this.mapLoading.set(true);
    this.mapMessage.set('Buscando ubicación...');
    const result = await this.#geocoding.searchAddress({
      addressLine: this.text('direccion'),
      city: this.location.city || this.selectedCityName(),
      state: this.location.state || this.selectedState()?.name,
      countryCode: this.location.country,
      countryName: this.selectedCountry()?.name,
    });

    if (!result) {
      this.form['latitude'] = null;
      this.form['longitude'] = null;
      this.mapEmbedUrl.set(null);
      this.mapMessage.set('No encontré esa dirección. Revisa país, región, comuna y dirección puntual.');
      this.mapLoading.set(false);
      return;
    }

    this.setCoordinates(result.latitude, result.longitude);
    this.mapMessage.set(`Ubicación detectada: ${result.displayName}`);
    this.mapLoading.set(false);
  }

  private text(key: string): string {
    return String(this.form[key] ?? '').trim();
  }

  private sanitizeHolderDocument(value: unknown): string {
    const text = String(value ?? '').trim();
    if (!text) return '';
    if (text.includes('@') && !/^https?:\/\//i.test(text)) return '';
    return text;
  }

  private numberOrNull(value: unknown): number | null {
    if (value === undefined || value === null || value === '') return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  locationReadyForSearch(): boolean {
    return !!this.text('direccion') && !!this.location.country && !!this.location.state && !!this.location.city;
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
    return this.location.country === 'CL';
  }

  private normalizedLocationPayload(): Record<string, string | undefined> {
    return this.#locationCatalog.toRegistrationApi(this.location);
  }

  private serviceFlag(services: Record<string, unknown>, key: string, aliases: string[] = []): boolean {
    if (services[key] !== undefined) return services[key] === true;
    for (const alias of aliases) {
      if (services[alias] !== undefined) return services[alias] === true;
    }
    return true;
  }

  private ensureGeneratedCommerceId(): string {
    const existing = String(this.registration?.ciervoId ?? this.generatedCommerceId() ?? '').trim();
    if (existing) return existing;
    const country = String(this.form['pais'] ?? 'CO').toUpperCase();
    const suffix = `${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const generated = `${country}-COM-${suffix}`;
    this.generatedCommerceId.set(generated);
    return generated;
  }

  private prefillLocationFromBusiness(): void {
    if (this.businessLocationPrefilled) return;
    const businessId = this.registration?.businessId ?? this.#businessContext.activeBusinessId();
    if (!businessId) return;

    this.#businesses.getBusinessById(businessId).subscribe({
      next: response => {
        const business = (response.value ?? response.data ?? null) as Record<string, unknown> | null;
        if (!business) return;
        this.applyBusinessLocation(business);
        this.businessLocationPrefilled = true;
      },
      error: () => {
        this.businessLocationPrefilled = true;
      },
    });
  }

  private applyBusinessLocation(business: Record<string, unknown>): void {
    const hasRegistrationAddress = !!this.text('direccion');
    const hasRegistrationCoords = this.hasCoordinates();

    if (!hasRegistrationAddress) {
      this.form['direccion'] = String(business['address'] ?? business['businessAddress'] ?? '').trim();
    }

    const businessLocation = this.#locationCatalog.fromApiRecord({
      countryCode: String(business['countryCode'] ?? business['country'] ?? this.form['pais'] ?? 'CO'),
      country: String(business['country'] ?? ''),
      state: String(business['state'] ?? business['departmentName'] ?? ''),
      city: String(business['city'] ?? ''),
    });

    if (!this.location.state || !this.location.city) {
      this.onLocationChange({
        country: businessLocation.country || this.location.country,
        state: businessLocation.state || this.location.state,
        city: businessLocation.city || this.location.city,
      }, false);
    }

    if (!hasRegistrationCoords) {
      const lat = this.numberOrNull(business['latitude']);
      const lng = this.numberOrNull(business['longitude']);
      if (lat !== null && lng !== null) {
        this.setCoordinates(lat, lng);
        this.mapMessage.set('Ubicacion precargada desde tu comercio. Puedes ajustarla si lo necesitas.');
      }
    }
  }
}
