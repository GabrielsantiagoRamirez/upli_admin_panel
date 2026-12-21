import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { AlertService } from '../../../services/alert.service';
import { Club } from '../../../interfaces/club';
import { StorageService } from '../../../services/storage.service';
import { NgOptimizedImage, CommonModule } from '@angular/common';
import { CategoryPipe } from '../../../common/category.pipe';
import { StatusEnum } from '../../../interfaces/status-enum';
import { FormsModule } from '@angular/forms';
import { AdminBusinessesService } from '../../../core/admin-api/admin-businesses.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { BusinessPayload } from '../../../core/admin-api/admin-business.models';
import { LocationCatalogService } from '../../../shared/locations/location-catalog.service';
import { LocationSelectorComponent } from '../../../shared/locations/location-selector/location-selector.component';
import { LocationFields } from '../../../shared/locations/location-value.models';
import { BusinessCategoryService } from '../../../services/business-category.service';
import { MediaUploaderComponent } from '../../../shared/media-uploader/media-uploader.component';
import { MediaItem } from '../../../core/admin-api/media.models';
import { AdminMembershipsService } from '../../../core/admin-api/admin-memberships.service';
import { BusinessMembershipContextService } from '../../../core/admin-api/business-membership-context.service';
import { AdminApiErrorHandler } from '../../../core/admin-api/admin-api-error.handler';
import { BusinessRegistrationService } from '../../../core/admin-api/business-registration.service';
import { isWebPlanEnforcementDisabled } from '../../../core/admin-api/web-commercial.config';
import { BusinessFinancialPanelComponent } from '../business-financial-panel/business-financial-panel.component';
import { CiervoQrDisplayComponent } from '../../../shared/ciervo-qr-display/ciervo-qr-display.component';
import { CiervoQrShareContactsComponent } from '../../../shared/ciervo-qr-share-contacts/ciervo-qr-share-contacts.component';
import { GeocodingService } from '../../../shared/locations/geocoding.service';
import { accountTypesForCountry, banksForCountry } from '../../../shared/data/banks.data';
import { BusinessDocumentService } from '../../../core/admin-api/business-document.service';
import {
  ACCEPTED_PAYMENT_METHOD_OPTIONS,
  BusinessDeliveryCoverage,
  BusinessOperationalStatus,
  BusinessSocialLinks,
} from '../../../core/admin-api/admin-enabled-modules.models';

interface BusinessForm extends BusinessPayload {
  id?: number | string;
  legalName?: string;
  bankName?: string;
  bankAccountType?: string;
  bankAccountNumber?: string;
  bankAccountHolder?: string;
  bankAccountHolderDocument?: string;
  holderDocumentUrl?: string;
  marketplace?: boolean;
  delivery?: boolean;
  advertising?: boolean;
  giftCard?: boolean;
  pinPayment?: boolean;
  miPayment?: boolean;
  events?: boolean;
  internationalCharges?: boolean;
  adminPin?: string;
  supervisorPin?: string;
  cashierPin?: string;
  twoFactorEnabled?: boolean;
  allowedDevices?: string;
  phonesText?: string;
  emailsText?: string;
  socialInstagram?: string;
  socialFacebook?: string;
  socialTiktok?: string;
  socialX?: string;
  socialWebsite?: string;
  coverageRadiusKm?: number | null;
  coverageMinOrderAmount?: number | null;
  coverageEtaMin?: number | null;
  coverageEtaMax?: number | null;
}

type BusinessField = keyof BusinessForm;

interface ScheduleDay {
  key: string;
  label: string;
  short: string;
}

interface ScheduleDayValue {
  active: boolean;
  open: string;
  close: string;
}

type AmenityField =
  | 'open24Hours'
  | 'acceptsCiervoPayments'
  | 'hasDelivery'
  | 'requiresReservation'
  | 'isFamilyFriendly'
  | 'isPetFriendly'
  | 'isAccessible'
  | 'hasParking';

interface GeocodeResult {
  lat: string;
  lon: string;
  display_name?: string;
}

@Component({
  selector: 'app-club-list',
  imports: [CommonModule, FormsModule, NgOptimizedImage, CategoryPipe, MediaUploaderComponent, LocationSelectorComponent, BusinessFinancialPanelComponent, CiervoQrDisplayComponent, CiervoQrShareContactsComponent],
  templateUrl: './club-list.component.html',
  styleUrl: './club-list.component.scss'
})
export class ClubListComponent implements OnInit {
  private readonly pendingApprovalStatus = 1;


  #alertService = inject(AlertService);
  #adminBusinessesService = inject(AdminBusinessesService);
  #adminSessionService = inject(AdminSessionService);
  #businessContext = inject(BusinessContextService);
  #apiErrorService = inject(ApiErrorService);
  #businessCategoryService = inject(BusinessCategoryService);
  #storageService = inject(StorageService);
  #membershipsService = inject(AdminMembershipsService);
  #membershipContext = inject(BusinessMembershipContextService);
  #apiErrorHandler = inject(AdminApiErrorHandler);
  #businessRegistrationService = inject(BusinessRegistrationService);
  #locationCatalog = inject(LocationCatalogService);
  #geocoding = inject(GeocodingService);
  #documents = inject(BusinessDocumentService);
  #http = inject(HttpClient);
  #sanitizer = inject(DomSanitizer);
  #router = inject(Router);

  showAdminPin = true;
  showSupervisorPin = true;
  showCashierPin = true;

  protected clubList = signal<Club[]>([]);
  protected clubListFiltered = signal<Club[]>([]);
  protected categoryGroups = this.#businessCategoryService.categoryGroups;

  readonly amenityFields: Array<{ key: AmenityField; label: string }> = [
    { key: 'open24Hours', label: 'Abierto 24 horas' },
    { key: 'acceptsCiervoPayments', label: 'Acepta pagos CIERVO' },
    { key: 'hasDelivery', label: 'Tiene delivery' },
    { key: 'requiresReservation', label: 'Requiere / ofrece reserva' },
    { key: 'isFamilyFriendly', label: 'Apto familias' },
    { key: 'isPetFriendly', label: 'Pet friendly' },
    { key: 'isAccessible', label: 'Accesible' },
    { key: 'hasParking', label: 'Estacionamiento' },
  ];
  readonly paymentMethodOptions = ACCEPTED_PAYMENT_METHOD_OPTIONS;
  readonly operationalStatusOptions: Array<{ value: BusinessOperationalStatus; label: string }> = [
    { value: 'open', label: 'Abierto' },
    { value: 'closed', label: 'Cerrado' },
    { value: 'paused', label: 'Pausado' },
  ];
  promoVideoMedia: MediaItem | null = null;
  private storageBasePathImages = 'clubs/images/';
  loading = signal<boolean>(false);
  error = signal<string>('');
  businessLimit = computed(() => {
    const row = this.#membershipContext.usageRows().find(item => item.key === 'businesses' || item.key === 'businesses.max');
    return row?.limit ?? null;
  });
  selectedBusinessId = '';
  selectedBusiness?: Club;
  selectedDocumentFile?: File;
  selectedHolderDocumentFile?: File;
  holderDocumentMessage = '';
  logoMedia: MediaItem | null = null;
  coverMedia: MediaItem | null = null;
  galleryMedia: MediaItem[] = [];
  submitted = false;
  citySearch = '';
  filterCitySearch = '';
  sameScheduleForSelectedDays = false;
  mapSearch = '';
  mapMessage = '';
  mapLoading = false;
  mapCenter = { lat: 4.711, lng: -74.0721 };
  markerPosition = { x: 50, y: 50 };
  mapEmbedUrl?: SafeResourceUrl;

  readonly weekDays: ScheduleDay[] = [
    { key: 'mon', label: 'Lunes', short: 'Lun' },
    { key: 'tue', label: 'Martes', short: 'Mar' },
    { key: 'wed', label: 'Miercoles', short: 'Mie' },
    { key: 'thu', label: 'Jueves', short: 'Jue' },
    { key: 'fri', label: 'Viernes', short: 'Vie' },
    { key: 'sat', label: 'Sabado', short: 'Sab' },
    { key: 'sun', label: 'Domingo', short: 'Dom' },
  ];

  scheduleDays: Record<string, ScheduleDayValue> = this.createDefaultSchedule();

  filterLocation: LocationFields = { country: '', state: '', city: '' };
  businessLocation: LocationFields = { country: '', state: '', city: '' };

  filters = {
    query: '',
    category: 0,
    statusId: -1,
  };

  businessPayload: BusinessForm = this.getEmptyBusinessForm();

  isSuperAdmin = () => this.#adminSessionService.isSuperAdmin();
  isBusinessAdmin = () => this.#adminSessionService.isBusinessAdmin();
  canCreateBusinesses = () => this.isBusinessAdmin() && this.#membershipContext.canCreateResource('businesses');
  canEditBusinesses = () => this.isBusinessAdmin();
  canUseGlobalManagement = () => this.isSuperAdmin();
  hasReachedBusinessLimit = () => this.isBusinessAdmin() && !this.#membershipContext.canCreateResource('businesses') && !this.selectedBusinessId;
  pageTitle = () => this.isSuperAdmin() ? 'Negocios registrados' : 'Mis comercios';
  webPlansDisabled = () => isWebPlanEnforcementDisabled();

  ngOnInit(): void {
    this.loadBusinessCategories();
    if (this.isBusinessAdmin() && !this.#membershipContext.loaded()) {
      this.#membershipContext.load().subscribe();
    }
    this.getBusinesses();
  }

  loadBusinessCategories(): void {
    this.#businessCategoryService.load().subscribe();
  }

  experienceBucketLabel(categoryId?: number | null): string {
    return this.#businessCategoryService.getBucketLabel(
      this.#businessCategoryService.getBucket(categoryId)
    );
  }

  activeAmenityLabels(source?: Club | BusinessForm | null): string[] {
    if (!source) return [];
    return this.amenityFields
      .filter((field) => !!source[field.key])
      .map((field) => field.label);
  }

  onOpen24HoursToggle(): void {
    if (!this.businessPayload.open24Hours) return;
    for (const day of this.weekDays) {
      this.scheduleDays[day.key] = { active: true, open: '00:00', close: '00:00' };
    }
    this.sameScheduleForSelectedDays = true;
    this.syncScheduleString();
  }

  onAmenityChange(field: AmenityField): void {
    if (field === 'open24Hours') this.onOpen24HoursToggle();
  }

  isPaymentMethodSelected(method: string): boolean {
    return (this.businessPayload.acceptedPaymentMethods ?? []).includes(method);
  }

  togglePaymentMethod(method: string): void {
    const current = new Set(this.businessPayload.acceptedPaymentMethods ?? []);
    if (current.has(method)) current.delete(method);
    else current.add(method);
    this.businessPayload.acceptedPaymentMethods = Array.from(current);
  }

  getBusinesses() {
    this.loading.set(true);
    this.error.set('');

    this.#adminBusinessesService.getBusinesses().subscribe({
      next: (data) => {
        const result = this.extractBusinessArray(data);
        this.loading.set(false);
        const businesses = result
          .map(item => this.normalizeBusiness(item))
          .filter((item): item is Club => !!item);
        this.clubList.set(businesses);
        this.applyFilters();
        if (!this.isSuperAdmin() && businesses.length === 1) this.selectBusinessForEdit(businesses[0]);
      },
      error: (ex) => {
        if (!this.isSuperAdmin()) {
          this.loadActiveBusinessFallback(ex);
          return;
        }
        this.loading.set(false);
        const msg = this.#apiErrorService.getErrorMessage(ex);
        this.error.set(msg);
        this.#alertService.displayError(msg);
      }
    });
  }

  getCDNImage = (id: number) => this.#storageService.getFileByPath(this.storageBasePathImages + id.toString());

  onImageError(event: Event): void {
    const target = event.target as HTMLImageElement;
    target.src = 'logo.png';
  }

  applyFilters(): void {
    const query = this.filters.query.trim().toLowerCase();
    this.clubListFiltered.set(
      this.clubList().filter(club => {
        const matchesQuery = !query
          || club.name?.toLowerCase().includes(query)
          || club.description?.toLowerCase().includes(query)
          || club.country?.toLowerCase().includes(query)
          || club.city?.toLowerCase().includes(query)
          || club.state?.toLowerCase().includes(query)
          || club.id?.toString().toLowerCase().includes(query);
        const matchesCountry = !this.filterLocation.country
          || this.#locationCatalog.getCountryCode(club.country) === this.filterLocation.country;
        const matchesState = !this.filterLocation.state || club.state === this.filterLocation.state;
        const matchesCity = !this.filterLocation.city || club.city === this.filterLocation.city;
        const matchesCategory = this.filters.category === 0 || club.category === Number(this.filters.category);
        const matchesStatus = this.filters.statusId === -1 || club.statusId === Number(this.filters.statusId);

        return matchesQuery && matchesCountry && matchesState && matchesCity && matchesCategory && matchesStatus;
      })
    );
  }

  onFilterLocationChange(next: LocationFields): void {
    this.filterLocation = next;
    this.applyFilters();
  }

  onBusinessLocationChange(next: LocationFields): void {
    this.businessLocation = next;
    const apiLocation = this.#locationCatalog.toBusinessApi(next);
    this.businessPayload.country = apiLocation.country;
    this.businessPayload.state = apiLocation.state;
    this.businessPayload.city = apiLocation.city;
    this.centerMapFromLocation();
  }

  onCountryChange(): void {
    this.onBusinessLocationChange(this.#locationCatalog.resetDependentFields('country', this.businessLocation));
    this.businessPayload.bankName = '';
    this.businessPayload.bankAccountType = '';
  }

  banksForSelectedCountry() {
    return banksForCountry(this.businessLocation.country);
  }

  accountTypesForSelectedCountry() {
    return accountTypesForCountry(this.businessLocation.country);
  }

  togglePinVisibility(field: 'admin' | 'supervisor' | 'cashier'): void {
    if (field === 'admin') this.showAdminPin = !this.showAdminPin;
    if (field === 'supervisor') this.showSupervisorPin = !this.showSupervisorPin;
    if (field === 'cashier') this.showCashierPin = !this.showCashierPin;
  }

  onStateChange(): void {
    this.onBusinessLocationChange(this.#locationCatalog.resetDependentFields('state', this.businessLocation));
  }

  onCityChange(): void {
    this.onBusinessLocationChange({ ...this.businessLocation });
  }

  updateClubStatus(club: Club, statusId = StatusEnum.Enabled) {
    if (!this.isSuperAdmin()) return;
    this.loading.set(true);
    this.#adminBusinessesService.updateStatus(club.id!, { statusId }).subscribe({
      next: () => {
        this.loading.set(false);
        this.clubList.set(this.clubList().map(x => x.id === club.id ? { ...x, statusId } : x));
        this.applyFilters();
        this.#alertService.displaySuccess('Estado actualizado correctamente.');
      },
      error: (ex) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(ex));
      }
    });
  }

  approveBusiness(club: Club): void {
    if (!this.isSuperAdmin() || !club.id) return;
    this.loading.set(true);
    this.#adminBusinessesService.approveBusiness(club.id).subscribe({
      next: () => {
        this.loading.set(false);
        this.clubList.set(this.clubList().filter(item => item.id !== club.id));
        this.applyFilters();
        this.#alertService.displaySuccess('Negocio aprobado correctamente.');
      },
      error: (ex) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(ex));
      }
    });
  }

  saveBusiness() {
    this.submitted = true;
    if (!this.canEditBusinesses()) {
      this.#alertService.displayError('SuperAdmin solo puede revisar, aprobar, activar o inactivar negocios.');
      return;
    }
    if (!this.selectedBusinessId && this.hasReachedBusinessLimit()) {
      this.#alertService.displayError(`Ya alcanzaste el limite de ${this.businessLimit()} comercios de tu plan.`);
      return;
    }
    if (!this.isBusinessPayloadValid()) {
      this.#alertService.displayError('Completa los campos obligatorios marcados para guardar el negocio.');
      return;
    }

    if (!this.selectedBusinessId && !this.canCreateBusinesses()) {
      this.#alertService.displayError('No puedes crear mas comercios desde esta cuenta.');
      return;
    }

    this.selectedBusinessId ? this.updateBusiness() : this.createBusiness();
  }

  createBusiness() {
    if (!this.canCreateBusinesses()) return;
    this.loading.set(true);
    if (this.isBusinessAdmin()) {
      this.#businessRegistrationService.createRegistration(this.buildRegistrationPayload()).subscribe({
        next: (response) => {
          if (response.status === false || response.success === false) {
            this.loading.set(false);
            this.#alertService.displayError(response.msg ?? response.message ?? 'No se pudo crear el registro.');
            return;
          }

          const created = (response.value ?? response.data ?? response) as Record<string, unknown>;
          const registrationId = created['id'] ?? created['registrationId'];
          const businessId = created['businessId'] ?? created['id'];
          const registrationKey = registrationId !== undefined && registrationId !== null && registrationId !== ''
            ? String(registrationId)
            : '';
          const businessKey = businessId !== undefined && businessId !== null && businessId !== ''
            ? String(businessId)
            : '';

          this.loading.set(false);
          this.#alertService.displaySuccess(
            businessKey
              ? `Comercio creado correctamente. ID comercio: ${businessKey}`
              : 'Registro creado correctamente.'
          );

          if (businessKey) {
            this.#adminSessionService.updateSession({ businessId: businessKey });
            this.#businessContext.setSelectedBusinessId(businessKey);
          }

          const legalDocument = this.selectedDocumentFile;
          const holderDocument = this.selectedHolderDocumentFile;
          void this.uploadPendingDocuments(registrationKey, businessKey, legalDocument, holderDocument);
          this.resetBusinessForm();
          this.getBusinesses();
        },
        error: (ex) => {
          this.loading.set(false);
          this.#apiErrorHandler.fail(ex);
        }
      });
      return;
    }
    this.#adminBusinessesService.createBusiness(this.buildBusinessPayload()).subscribe({
      next: (response) => {
        const created = this.extractData(response) as Club | null;
        const createdId = this.getValue(created, 'id', 'ID') as number | string | undefined;
        this.afterBusinessSaved(createdId);
      },
      error: (ex) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(ex));
      }
    });
  }

  updateBusiness() {
    if (!this.selectedBusinessId) return;
    this.loading.set(true);
    this.#adminBusinessesService
      .updateBusiness(this.selectedBusinessId, this.buildBusinessPayload())
      .subscribe({
        next: () => this.afterBusinessSaved(this.selectedBusinessId),
        error: (ex) => {
          this.loading.set(false);
          this.#apiErrorHandler.fail(ex);
        }
      });
  }

  toggleHighlight(club: Club, highlighted: boolean) {
    if (!this.isSuperAdmin()) return;
    this.loading.set(true);
    this.#adminBusinessesService.highlightBusiness(club.id!, highlighted).subscribe({
      next: () => {
        this.loading.set(false);
        this.#alertService.displaySuccess(
          highlighted ? 'Negocio marcado como destacado.' : 'Negocio retirado de destacados.'
        );
      },
      error: (ex) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(ex));
      }
    });
  }

  viewBusinessStaff(club: Club): void {
    if (!club.id) return;
    this.#businessContext.setSelectedBusinessId(club.id);
    if (this.isSuperAdmin()) {
      this.#router.navigate(['/admin/staff'], {
        queryParams: { businessId: club.id },
      });
      return;
    }
    this.#router.navigate(['/owner/businesses', club.id, 'staff']);
  }

  manageBusinessModule(club: Club, module: string): void {
    if (!club.id || this.isSuperAdmin()) return;
    this.#businessContext.setSelectedBusinessId(club.id);
    this.#router.navigate(['/owner/businesses', club.id, module]);
  }

  businessQrPayload(club: Club | null | undefined): string {
    if (!club?.id) return '';
    const explicit = String(club.qrCode ?? '').trim();
    if (explicit) return explicit;
    return `ciervo://business/${club.id}`;
  }

  selectBusinessForEdit(club: Club): void {
    const normalized = this.normalizeBusiness(club);
    if (!normalized) return;
    this.selectedBusiness = normalized;
    this.selectedBusinessId = String(normalized.id ?? '');
    if (!this.isSuperAdmin() && this.selectedBusinessId) {
      this.#businessContext.setSelectedBusinessId(this.selectedBusinessId);
    }
    this.selectedDocumentFile = undefined;
    const source = club as unknown as Record<string, unknown>;
    this.logoMedia = this.toMedia(source['logo'] ?? source['logoMedia'], source['logoId'] ?? source['logoMediaId'], source['logoUrl']);
    this.coverMedia = this.toMedia(
      source['cover'] ?? source['coverMedia'] ?? source['banner'],
      source['coverId'] ?? source['bannerMediaId'],
      source['coverUrl'],
    );
    this.promoVideoMedia = this.toMedia(source['promoVideo'], source['promoVideoMediaId']);
    const gallery = source['gallery'] ?? source['media'] ?? source['photoMediaIds'];
    this.galleryMedia = Array.isArray(gallery)
      ? gallery.map(item => typeof item === 'object' ? this.toMedia(item) : this.toMedia(null, item)).filter((item): item is MediaItem => !!item)
      : [];
    this.submitted = false;
    const social = (source['socialLinks'] && typeof source['socialLinks'] === 'object'
      ? source['socialLinks'] as BusinessSocialLinks
      : {}) as BusinessSocialLinks;
    const coverage = (source['deliveryCoverage'] && typeof source['deliveryCoverage'] === 'object'
      ? source['deliveryCoverage'] as BusinessDeliveryCoverage
      : {}) as BusinessDeliveryCoverage;
    const phones = Array.isArray(source['phones']) ? source['phones'].map(String) : [];
    const emails = Array.isArray(source['emails']) ? source['emails'].map(String) : [];
    this.businessPayload = {
      id: normalized.id,
      name: normalized.name ?? '',
      description: normalized.description ?? '',
      phone: normalized.phone ?? '',
      whatsapp: normalized.whatsapp ?? '',
      schedule: normalized.schedule ?? '',
      address: normalized.address ?? '',
      latitude: normalized.latitude ?? null,
      longitude: normalized.longitude ?? null,
      country: normalized.country ?? '',
      state: normalized.state ?? '',
      city: normalized.city ?? '',
      category: this.toNullableNumber(normalized.category) ?? this.toNullableNumber(source['categoryId']) ?? undefined,
      categoryId: this.toNullableNumber(source['categoryId'] ?? normalized.category) ?? undefined,
      identityDocument: normalized.identityDocument ?? '',
      statusId: Number(normalized.statusId ?? StatusEnum.Enabled),
      legalName: String(this.getValue(source, 'legalName', 'businessLegalName', 'razonSocial') ?? ''),
      open24Hours: this.toBoolean(this.getValue(source, 'open24Hours', 'OPEN_24_HOURS'), false),
      acceptsCiervoPayments: this.toBoolean(this.getValue(source, 'acceptsCiervoPayments', 'ACCEPTS_CIERVO_PAYMENTS'), true),
      requiresReservation: this.toBoolean(this.getValue(source, 'requiresReservation', 'REQUIRES_RESERVATION'), false),
      isFamilyFriendly: this.toBoolean(this.getValue(source, 'isFamilyFriendly', 'IS_FAMILY_FRIENDLY'), false),
      isPetFriendly: this.toBoolean(this.getValue(source, 'isPetFriendly', 'IS_PET_FRIENDLY'), false),
      isAccessible: this.toBoolean(this.getValue(source, 'isAccessible', 'IS_ACCESSIBLE'), false),
      hasParking: this.toBoolean(this.getValue(source, 'hasParking', 'HAS_PARKING'), false),
      phonesText: phones.join(', ') || (normalized.phone ?? ''),
      emailsText: emails.join(', '),
      socialInstagram: social.instagram ?? '',
      socialFacebook: social.facebook ?? '',
      socialTiktok: social.tiktok ?? '',
      socialX: social.x ?? '',
      socialWebsite: social.website ?? '',
      acceptedPaymentMethods: Array.isArray(source['acceptedPaymentMethods'])
        ? source['acceptedPaymentMethods'].map(String)
        : ['wallet', 'qr', 'nfc'],
      operationalStatus: (String(source['operationalStatus'] ?? 'open') as BusinessOperationalStatus),
      operationalStatusManualOverride: source['operationalStatusManualOverride'] === true,
      coverageRadiusKm: coverage.radiusKm ?? null,
      coverageMinOrderAmount: coverage.minOrderAmount ?? null,
      coverageEtaMin: coverage.estimatedMinutesMin ?? null,
      coverageEtaMax: coverage.estimatedMinutesMax ?? null,
      subcategoryIds: Array.isArray(source['subcategoryIds'])
        ? source['subcategoryIds'].map(Number).filter(Number.isFinite)
        : [],
      ...(() => {
        const flags = this.resolveServiceFlags(source, String(normalized.id ?? ''));
        return {
          ...flags,
          hasDelivery: this.toBoolean(this.getValue(source, 'hasDelivery', 'HAS_DELIVERY'), false) || flags.delivery,
        };
      })(),
    };
    this.businessLocation = this.#locationCatalog.fromApiRecord(normalized);
    this.applyScheduleString(normalized.schedule ?? '');
    if (source['scheduleJson']) this.applyScheduleJson(source['scheduleJson']);
    this.mapSearch = normalized.address ?? '';
    this.syncMapFromPayload();
    if (!this.isSuperAdmin() && this.selectedBusinessId) {
      this.#businessContext.loadEnabledModules(this.selectedBusinessId).subscribe();
    }
  }

  resetBusinessForm(): void {
    if (!this.canEditBusinesses() && this.selectedBusiness) {
      this.selectBusinessForEdit(this.selectedBusiness);
      return;
    }

    this.selectedBusinessId = '';
    this.selectedBusiness = undefined;
    this.businessPayload = this.getEmptyBusinessForm();
    this.businessLocation = this.#locationCatalog.emptyLocation();
    this.scheduleDays = this.createDefaultSchedule();
    this.mapSearch = '';
    this.mapMessage = '';
    this.syncMapFromPayload();
    this.selectedDocumentFile = undefined;
    this.selectedHolderDocumentFile = undefined;
    this.holderDocumentMessage = '';
    this.logoMedia = null;
    this.coverMedia = null;
    this.promoVideoMedia = null;
    this.galleryMedia = [];
    this.submitted = false;
  }

  onDocumentSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      this.#alertService.displayError('El documento legal debe ser un archivo PDF.');
      input.value = '';
      this.selectedDocumentFile = undefined;
      return;
    }

    this.selectedDocumentFile = file;
    this.businessPayload.identityDocument = '';
  }

  onHolderDocumentSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      this.#alertService.displayError('El documento del titular debe ser un archivo PDF.');
      input.value = '';
      this.selectedHolderDocumentFile = undefined;
      this.holderDocumentMessage = '';
      return;
    }

    this.selectedHolderDocumentFile = file;
    this.holderDocumentMessage = `PDF listo: ${file.name}. Se enviara a revision del SuperAdmin al guardar.`;
  }

  private async uploadPendingDocuments(
    registrationId: string,
    businessId: string,
    legalDocument?: File,
    holderDocument?: File,
  ): Promise<void> {
    if (!registrationId && !businessId) return;

    try {
      if (legalDocument && businessId) {
        await this.#documents.uploadBusinessDocument(businessId, legalDocument);
      }

      if (holderDocument && registrationId) {
        const url = await this.#documents.uploadRegistrationDocument(
          registrationId,
          holderDocument,
          'documentoTitular',
          businessId || null,
        );
        await firstValueFrom(this.#businessRegistrationService.addDocument(registrationId, {
          documentType: 'documentoTitular',
          url,
          fileName: holderDocument.name,
          notes: 'Documento del titular bancario para validacion SuperAdmin',
        }));
      }
    } catch {
      this.#alertService.displayError('El comercio se creo, pero uno o mas documentos quedaron pendientes. Sube los PDF desde Documentos.');
    }
  }

  documentDownload(club: Club | BusinessForm) {
    const documentPath = this.getDocumentPath(club);
    if (!documentPath) {
      this.#alertService.displayError('Sin documento cargado.');
      return;
    }

    try {
      this.#documents.open(documentPath);
    } catch (error) {
      this.#alertService.displayError(error instanceof Error ? error.message : 'No se pudo abrir el documento.');
    }
  }

  hasDocument(club?: Club | BusinessForm): boolean {
    return this.#documents.isValidReference(this.getDocumentPath(club));
  }

  primaryOwnerName(club: Club): string {
    const owner = this.getValue(club, 'primaryOwner', 'mainOwner', 'owner', 'businessOwner') as Record<string, unknown> | undefined;
    const directName = this.getValue(club, 'primaryOwnerName', 'ownerName', 'businessOwnerName');
    if (directName) return String(directName);
    if (!owner || typeof owner !== 'object') return 'Sin dueño principal';
    return String(
      this.getValue(owner, 'fullName', 'name', 'email') ?? 'Sin dueño principal'
    );
  }

  showFieldError(field: BusinessField): boolean {
    if (!this.submitted) return false;
    if (field === 'country' || field === 'state' || field === 'city') {
      return this.showLocationFieldError(field);
    }
    return !this.isFieldValid(field);
  }

  showLocationFieldError(field: 'country' | 'state' | 'city'): boolean {
    if (!this.submitted) return false;
    return !String(this.businessLocation[field] ?? '').trim();
  }

  toggleScheduleDay(dayKey: string): void {
    const day = this.scheduleDays[dayKey];
    if (!day) return;
    if (day.active && this.sameScheduleForSelectedDays) this.copyScheduleToActiveDays(dayKey);
    this.syncScheduleString();
  }

  updateScheduleTime(dayKey: string): void {
    if (this.sameScheduleForSelectedDays) this.copyScheduleToActiveDays(dayKey);
    this.syncScheduleString();
  }

  onSameScheduleToggle(): void {
    if (this.sameScheduleForSelectedDays) {
      const firstActiveDay = this.weekDays.find(day => this.scheduleDays[day.key]?.active);
      if (firstActiveDay) this.copyScheduleToActiveDays(firstActiveDay.key);
    }
    this.syncScheduleString();
  }

  copyScheduleToActiveDays(sourceKey: string): void {
    const source = this.scheduleDays[sourceKey];
    if (!source) return;
    this.weekDays.forEach(day => {
      if (day.key !== sourceKey && this.scheduleDays[day.key].active) {
        this.scheduleDays[day.key].open = source.open;
        this.scheduleDays[day.key].close = source.close;
      }
    });
    this.syncScheduleString();
  }

  async searchAddressOnMap(): Promise<void> {
    const addressLine = (this.mapSearch || this.businessPayload.address || '').trim();
    if (!addressLine || !this.businessLocation.city) {
      this.mapMessage = 'Escribe la dirección y selecciona ciudad/comuna para buscar en el mapa.';
      return;
    }

    this.mapLoading = true;
    this.mapMessage = 'Buscando ubicación...';
    const result = await this.#geocoding.searchAddress({
      addressLine,
      city: this.businessLocation.city,
      state: this.businessLocation.state,
      countryCode: this.businessLocation.country,
      countryName: this.#locationCatalog.getCountryName(this.businessLocation.country),
    });

    this.mapLoading = false;
    if (!result) {
      this.mapMessage = 'No encontramos esa dirección. Revisa país, región, comuna y dirección puntual.';
      return;
    }

    this.setCoordinates(result.latitude, result.longitude);
    this.mapSearch = result.displayName;
    this.mapMessage = 'Ubicación encontrada. El mapa muestra la zona más cercana a la dirección.';
  }

  useManualCoordinates(): void {
    this.mapMessage = 'Modo avanzado: puedes editar latitud y longitud si el mapa no encontro tu direccion.';
  }

  private afterBusinessSaved(businessId?: number | string | null): void {
    const id = businessId || this.selectedBusinessId;
    if (id && this.isBusinessAdmin()) {
      this.#adminSessionService.updateSession({ businessId: id });
      this.#businessContext.setSelectedBusinessId(id);
      this.#businessContext.loadEnabledModules(id).subscribe();
    }
    if (id && this.selectedDocumentFile) {
      this.#adminBusinessesService.uploadDocument(id, this.selectedDocumentFile).subscribe({
        next: (response) => {
          const result = this.extractData(response) as Record<string, unknown> | null;
          const documentUrl = this.getValue(result, 'identityDocument', 'storagePath', 'url', 'path') as string | undefined;
          if (documentUrl) this.businessPayload.identityDocument = documentUrl;
          this.finishSuccessfulSave('Negocio y documento guardados correctamente.');
        },
        error: (ex) => {
          this.loading.set(false);
          this.#alertService.displayError('El negocio se guardo, pero el documento no se pudo subir: ' + this.#apiErrorService.getErrorMessage(ex));
          this.getBusinesses();
        },
      });
      return;
    }

    this.finishSuccessfulSave('Negocio guardado correctamente.');
  }

  private finishSuccessfulSave(message: string): void {
    this.loading.set(false);
    this.#alertService.displaySuccess(message);
    if (this.selectedBusinessId) {
      this.cacheServiceFlags(this.selectedBusinessId, this.buildServicesPayload());
    }
    if (this.canEditBusinesses()) this.resetBusinessForm();
    this.getBusinesses();
  }

  private buildBusinessPayload(): BusinessPayload {
    this.syncScheduleString();
    const location = this.#locationCatalog.toBusinessApi(this.businessLocation);
    const phones = this.splitList(this.businessPayload.phonesText);
    const emails = this.splitList(this.businessPayload.emailsText);
    const socialLinks: BusinessSocialLinks = {
      instagram: this.businessPayload.socialInstagram?.trim() || null,
      facebook: this.businessPayload.socialFacebook?.trim() || null,
      tiktok: this.businessPayload.socialTiktok?.trim() || null,
      x: this.businessPayload.socialX?.trim() || null,
      website: this.businessPayload.socialWebsite?.trim() || null,
    };
    const deliveryCoverage: BusinessDeliveryCoverage = {
      radiusKm: this.toNullableNumber(this.businessPayload.coverageRadiusKm),
      minOrderAmount: this.toNullableNumber(this.businessPayload.coverageMinOrderAmount),
      estimatedMinutesMin: this.toNullableNumber(this.businessPayload.coverageEtaMin),
      estimatedMinutesMax: this.toNullableNumber(this.businessPayload.coverageEtaMax),
      polygon: null,
    };
    const categoryId = this.toNullableNumber(this.businessPayload.category) ?? undefined;
    return {
      name: this.businessPayload.name.trim(),
      description: this.businessPayload.description?.trim(),
      phone: phones[0] || this.businessPayload.phone?.trim(),
      whatsapp: this.businessPayload.whatsapp?.trim(),
      schedule: this.businessPayload.schedule?.trim(),
      scheduleJson: this.buildScheduleJson(),
      address: this.businessPayload.address.trim(),
      latitude: this.toNullableNumber(this.businessPayload.latitude),
      longitude: this.toNullableNumber(this.businessPayload.longitude),
      country: location.country,
      state: location.state,
      city: location.city,
      category: categoryId,
      categoryId,
      identityDocument: this.businessPayload.identityDocument?.trim(),
      statusId: Number(this.businessPayload.statusId),
      open24Hours: !!this.businessPayload.open24Hours,
      acceptsCiervoPayments: this.businessPayload.acceptsCiervoPayments !== false,
      hasDelivery: !!this.businessPayload.hasDelivery || !!this.businessPayload.delivery,
      requiresReservation: !!this.businessPayload.requiresReservation,
      isFamilyFriendly: !!this.businessPayload.isFamilyFriendly,
      isPetFriendly: !!this.businessPayload.isPetFriendly,
      isAccessible: !!this.businessPayload.isAccessible,
      hasParking: !!this.businessPayload.hasParking,
      phones,
      emails,
      socialLinks,
      acceptedPaymentMethods: this.businessPayload.acceptedPaymentMethods ?? [],
      deliveryCoverage,
      operationalStatus: this.businessPayload.operationalStatus || 'open',
      operationalStatusManualOverride: !!this.businessPayload.operationalStatusManualOverride,
      subcategoryIds: this.businessPayload.subcategoryIds ?? [],
      logoMediaId: this.logoMedia?.id != null ? Number(this.logoMedia.id) : null,
      bannerMediaId: this.coverMedia?.id != null ? Number(this.coverMedia.id) : null,
      promoVideoMediaId: this.promoVideoMedia?.id != null ? Number(this.promoVideoMedia.id) : null,
      photoMediaIds: this.galleryMedia.map(item => Number(item.id)).filter(Number.isFinite),
      services: this.buildServicesPayload(),
    };
  }

  private isBusinessPayloadValid(): boolean {
    return this.isFieldValid('name')
      && this.isFieldValid('address')
      && this.#locationCatalog.isComplete(this.businessLocation)
      && this.isFieldValid('statusId');
  }

  addGalleryMedia(item: MediaItem | null): void {
    if (!item) return;
    this.galleryMedia = [...this.galleryMedia.filter(current => current.id !== item.id), item];
  }

  private toMedia(value: unknown, fallbackId?: unknown, fallbackUrl?: unknown): MediaItem | null {
    const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {};
    const id = raw['id'] ?? fallbackId;
    return id ? { id: id as string | number, isPrimary: raw['isPrimary'] === true, order: Number(raw['order'] ?? 0) } : null;
  }

  private isFieldValid(field: BusinessField): boolean {
    const value = this.businessPayload[field];
    if (field === 'statusId') return value !== undefined && value !== null && value !== '';
    return value !== undefined && value !== null && String(value).trim() !== '';
  }

  private getEmptyBusinessForm(): BusinessForm {
    return {
      name: '',
      description: '',
      phone: '',
      whatsapp: '',
      schedule: '',
      address: '',
      latitude: null,
      longitude: null,
      country: '',
      state: '',
      city: '',
      category: undefined,
      identityDocument: '',
      statusId: StatusEnum.Created,
      legalName: '',
      open24Hours: false,
      acceptsCiervoPayments: true,
      hasDelivery: false,
      requiresReservation: false,
      isFamilyFriendly: false,
      isPetFriendly: false,
      isAccessible: false,
      hasParking: false,
      phonesText: '',
      emailsText: '',
      socialInstagram: '',
      socialFacebook: '',
      socialTiktok: '',
      socialX: '',
      socialWebsite: '',
      acceptedPaymentMethods: ['wallet', 'qr', 'nfc'],
      operationalStatus: 'open',
      operationalStatusManualOverride: false,
      coverageRadiusKm: null,
      coverageMinOrderAmount: null,
      coverageEtaMin: null,
      coverageEtaMax: null,
      subcategoryIds: [],
      bankName: '',
      bankAccountType: '',
      bankAccountNumber: '',
      bankAccountHolder: '',
      bankAccountHolderDocument: '',
      holderDocumentUrl: '',
      marketplace: true,
      delivery: false,
      advertising: false,
      giftCard: false,
      pinPayment: false,
      miPayment: false,
      events: false,
      internationalCharges: false,
      adminPin: '',
      supervisorPin: '',
      cashierPin: '',
      twoFactorEnabled: false,
      allowedDevices: '',
    };
  }

  private buildRegistrationPayload() {
    return {
      nombreComercial: this.businessPayload.name.trim(),
      razonSocial: String(this.businessPayload.legalName ?? '').trim(),
      businessDescription: this.businessPayload.description?.trim(),
      descripcionNegocio: this.businessPayload.description?.trim(),
      categoriaId: this.toNullableNumber(this.businessPayload.category),
      direccion: this.businessPayload.address.trim(),
      ...this.#locationCatalog.toRegistrationApi(this.businessLocation),
      addressLine: this.businessPayload.address.trim(),
      contacto: String(this.businessPayload.bankAccountHolder || '').trim() || undefined,
      emailContacto: undefined,
      telefonoContacto: this.businessPayload.phone?.trim() || this.businessPayload.whatsapp?.trim(),
      latitude: this.toNullableNumber(this.businessPayload.latitude),
      longitude: this.toNullableNumber(this.businessPayload.longitude),
      bankAccount: {
        banco: String(this.businessPayload.bankName ?? '').trim(),
        tipoCuenta: String(this.businessPayload.bankAccountType ?? '').trim(),
        numeroCuenta: String(this.businessPayload.bankAccountNumber ?? '').trim(),
        titular: String(this.businessPayload.bankAccountHolder ?? '').trim(),
        documentoTitular: String(this.businessPayload.holderDocumentUrl ?? this.businessPayload.bankAccountHolderDocument ?? '').trim(),
      },
      services: this.buildServicesPayload(),
      security: {
        pinAdministrador: String(this.businessPayload.adminPin ?? '').trim(),
        pinSupervisor: String(this.businessPayload.supervisorPin ?? '').trim(),
        pinCajero: String(this.businessPayload.cashierPin ?? '').trim(),
        twoFactorEnabled: this.businessPayload.twoFactorEnabled === true,
        dispositivosPermitidos: String(this.businessPayload.allowedDevices ?? '')
          .split(',')
          .map(item => item.trim())
          .filter(Boolean),
      },
    };
  }

  private buildServicesPayload(): Record<string, boolean> {
    return {
      marketplace: this.businessPayload.marketplace === true,
      delivery: this.businessPayload.delivery === true || this.businessPayload.hasDelivery === true,
      publicidad: this.businessPayload.advertising === true,
      advertising: this.businessPayload.advertising === true,
      giftCard: this.businessPayload.giftCard === true,
      pagoPorPin: this.businessPayload.pinPayment === true,
      pinPayment: this.businessPayload.pinPayment === true,
      pagoPorMi: this.businessPayload.miPayment === true,
      miPayment: this.businessPayload.miPayment === true,
      eventos: this.businessPayload.events === true,
      events: this.businessPayload.events === true,
      cobrosInternacionales: this.businessPayload.internationalCharges === true,
      internationalCharges: this.businessPayload.internationalCharges === true,
    };
  }

  private resolveServiceFlags(source: Record<string, unknown>, businessId: string): Pick<
    BusinessForm,
    'marketplace' | 'delivery' | 'advertising' | 'giftCard' | 'pinPayment' | 'miPayment' | 'events' | 'internationalCharges'
  > {
    const services = (
      source['services']
      ?? source['Services']
      ?? source['enabledServices']
      ?? source['EnabledServices']
      ?? {}
    ) as Record<string, unknown>;
    const cached = this.readCachedServiceFlags(businessId);
    const flag = (keys: string[], fallback: boolean): boolean => {
      for (const key of keys) {
        if (services[key] !== undefined) return services[key] === true;
        if (source[key] !== undefined) return source[key] === true;
      }
      if (cached) {
        for (const key of keys) {
          if (cached[key] !== undefined) return cached[key] === true;
        }
      }
      return fallback;
    };

    const delivery = flag(['delivery', 'hasDelivery', 'HAS_DELIVERY'], false);
    return {
      marketplace: flag(['marketplace'], true),
      delivery,
      advertising: flag(['advertising', 'publicidad'], false),
      giftCard: flag(['giftCard'], false),
      pinPayment: flag(['pinPayment', 'pagoPorPin'], false),
      miPayment: flag(['miPayment', 'pagoPorMi'], false),
      events: flag(['events', 'eventos'], false),
      internationalCharges: flag(['internationalCharges', 'cobrosInternacionales'], false),
    };
  }

  private cacheServiceFlags(businessId: string, services: Record<string, boolean>): void {
    if (!businessId || typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(this.serviceFlagsStorageKey(businessId), JSON.stringify(services));
    } catch {
      // ignore quota / private mode
    }
  }

  private readCachedServiceFlags(businessId: string): Record<string, boolean> | null {
    if (!businessId || typeof localStorage === 'undefined') return null;
    try {
      const raw = localStorage.getItem(this.serviceFlagsStorageKey(businessId));
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object') return null;
      return Object.fromEntries(
        Object.entries(parsed).map(([key, value]) => [key, value === true])
      );
    } catch {
      return null;
    }
  }

  private serviceFlagsStorageKey(businessId: string): string {
    return `ciervo.business.services.${businessId}`;
  }

  private createDefaultSchedule(): Record<string, ScheduleDayValue> {
    return this.weekDays.reduce((result, day) => {
      result[day.key] = {
        active: false,
        open: '18:00',
        close: '03:00',
      };
      return result;
    }, {} as Record<string, ScheduleDayValue>);
  }

  private applyScheduleString(schedule: string): void {
    this.scheduleDays = this.createDefaultSchedule();
    const trimmed = schedule?.trim();
    if (!trimmed) return;

    const segments = trimmed.split(/\s*\/\s*/);
    for (const segment of segments) {
      const match = segment.trim().match(/^(.+?)\s+(\d{1,2}:\d{2}\s*(?:AM|PM))\s*-\s*(\d{1,2}:\d{2}\s*(?:AM|PM))$/i);
      if (!match) continue;
      const [, dayPart, openRaw, closeRaw] = match;
      const open = this.parseDisplayTimeToInput(openRaw);
      const close = this.parseDisplayTimeToInput(closeRaw);
      for (const key of this.expandDayKeys(dayPart.trim())) {
        if (this.scheduleDays[key]) {
          this.scheduleDays[key] = { active: true, open, close };
        }
      }
    }
  }

  private applyScheduleJson(value: unknown): void {
    if (!value || typeof value !== 'object') return;
    const map: Record<string, string> = {
      monday: 'mon', tuesday: 'tue', wednesday: 'wed', thursday: 'thu',
      friday: 'fri', saturday: 'sat', sunday: 'sun',
      mon: 'mon', tue: 'tue', wed: 'wed', thu: 'thu', fri: 'fri', sat: 'sat', sun: 'sun',
    };
    const raw = value as Record<string, unknown>;
    for (const [dayName, slots] of Object.entries(raw)) {
      const key = map[dayName.toLowerCase()];
      if (!key || !this.scheduleDays[key]) continue;
      if (slots === true || slots === 'open') {
        this.scheduleDays[key] = { active: true, open: '00:00', close: '00:00' };
        continue;
      }
      if (!Array.isArray(slots) || slots.length === 0) {
        this.scheduleDays[key] = { ...this.scheduleDays[key], active: false };
        continue;
      }
      const first = slots[0] as Record<string, unknown>;
      const open = String(first['from'] ?? first['open'] ?? '18:00');
      const close = String(first['to'] ?? first['close'] ?? '03:00');
      this.scheduleDays[key] = { active: true, open, close };
    }
    this.syncScheduleString();
  }

  private buildScheduleJson(): Record<string, Array<{ from: string; to: string }>> {
    const dayNames: Record<string, string> = {
      mon: 'monday', tue: 'tuesday', wed: 'wednesday', thu: 'thursday',
      fri: 'friday', sat: 'saturday', sun: 'sunday',
    };
    const result: Record<string, Array<{ from: string; to: string }>> = {};
    for (const day of this.weekDays) {
      const value = this.scheduleDays[day.key];
      const name = dayNames[day.key];
      result[name] = value?.active ? [{ from: value.open, to: value.close }] : [];
    }
    return result;
  }

  private splitList(value?: string | null): string[] {
    return String(value ?? '')
      .split(/[,;\n]+/)
      .map(item => item.trim())
      .filter(Boolean);
  }

  private expandDayKeys(dayPart: string): string[] {
    const shortToKey = Object.fromEntries(
      this.weekDays.map(day => [day.short.toLowerCase(), day.key]),
    );
    if (dayPart.includes('-')) {
      const [start, end] = dayPart.split('-').map(part => part.trim().toLowerCase());
      const startIdx = this.weekDays.findIndex(day => day.short.toLowerCase() === start);
      const endIdx = this.weekDays.findIndex(day => day.short.toLowerCase() === end);
      if (startIdx >= 0 && endIdx >= 0) {
        const keys: string[] = [];
        for (let index = startIdx; index <= endIdx; index += 1) {
          keys.push(this.weekDays[index].key);
        }
        return keys;
      }
    }
    const key = shortToKey[dayPart.toLowerCase()];
    return key ? [key] : [];
  }

  private parseDisplayTimeToInput(value: string): string {
    const match = value.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) return value.trim();
    let hour = Number(match[1]);
    const minute = match[2];
    const period = match[3].toUpperCase();
    if (period === 'PM' && hour !== 12) hour += 12;
    if (period === 'AM' && hour === 12) hour = 0;
    return `${String(hour).padStart(2, '0')}:${minute}`;
  }

  private syncScheduleString(): void {
    const activeDays = this.weekDays.filter(day => this.scheduleDays[day.key]?.active);
    if (!activeDays.length) {
      this.businessPayload.schedule = '';
      return;
    }

    const groups: { days: ScheduleDay[]; open: string; close: string }[] = [];
    activeDays.forEach(day => {
      const value = this.scheduleDays[day.key];
      const last = groups[groups.length - 1];
      if (last && last.open === value.open && last.close === value.close) {
        last.days.push(day);
      } else {
        groups.push({ days: [day], open: value.open, close: value.close });
      }
    });

    this.businessPayload.schedule = groups
      .map(group => `${this.formatDayRange(group.days)} ${this.formatTime(group.open)} - ${this.formatTime(group.close)}`)
      .join(' / ');
  }

  private formatDayRange(days: ScheduleDay[]): string {
    if (days.length === 1) return days[0].short;
    return `${days[0].short}-${days[days.length - 1].short}`;
  }

  private formatTime(value: string): string {
    if (!value) return '--:--';
    const [hourRaw, minute = '00'] = value.split(':');
    const hour = Number(hourRaw);
    if (!Number.isFinite(hour)) return value;
    const period = hour >= 12 ? 'PM' : 'AM';
    const normalizedHour = hour % 12 || 12;
    return `${normalizedHour}:${minute} ${period}`;
  }

  private centerMapFromLocation(): void {
    const coordinatesByCountry: Record<string, { lat: number; lng: number }> = {
      CO: { lat: 4.711, lng: -74.0721 },
      CL: { lat: -33.4489, lng: -70.6693 },
    };
    const center = coordinatesByCountry[this.businessLocation.country] ?? this.mapCenter;
    this.mapCenter = center;
    if (!this.businessPayload.latitude || !this.businessPayload.longitude) this.setCoordinates(center.lat, center.lng);
  }

  private syncMapFromPayload(): void {
    const lat = this.toNullableNumber(this.businessPayload.latitude) ?? this.mapCenter.lat;
    const lng = this.toNullableNumber(this.businessPayload.longitude) ?? this.mapCenter.lng;
    this.setCoordinates(lat, lng);
  }

  private setCoordinates(lat: number, lng: number): void {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    this.mapCenter = { lat, lng };
    this.markerPosition = { x: 50, y: 50 };
    this.businessPayload.latitude = Number(lat.toFixed(6));
    this.businessPayload.longitude = Number(lng.toFixed(6));
    this.mapEmbedUrl = this.buildMapEmbedUrl(lat, lng);
  }

  private buildMapEmbedUrl(lat: number, lng: number): SafeResourceUrl {
    const delta = 0.012;
    const bbox = [
      (lng - delta).toFixed(6),
      (lat - delta).toFixed(6),
      (lng + delta).toFixed(6),
      (lat + delta).toFixed(6),
    ].join(',');
    const url = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat.toFixed(6)},${lng.toFixed(6)}`;
    return this.#sanitizer.bypassSecurityTrustResourceUrl(url);
  }

  private normalizeBusiness(club: Club | null): Club | null {
    if (!club) return null;
    return {
      ...club,
      id: this.getValue(club, 'id', 'ID') as number,
      creationDate: this.getValue(club, 'creationDate', 'CREATION_DATE') as string | undefined,
      name: this.getValue(club, 'name', 'NAME') as string | undefined,
      description: this.getValue(club, 'description', 'DESCRIPTION') as string | undefined,
      phone: this.getValue(club, 'phone', 'PHONE') as string | undefined,
      whatsapp: this.getValue(club, 'whatsapp', 'WHATSAPP') as string | undefined,
      schedule: this.getValue(club, 'schedule', 'SCHEDULE') as string | undefined,
      address: this.getValue(club, 'address', 'ADDRESS') as string | undefined,
      latitude: this.toNullableNumber(this.getValue(club, 'latitude', 'LATITUDE')) ?? undefined,
      longitude: this.toNullableNumber(this.getValue(club, 'longitude', 'LONGITUDE')) ?? undefined,
      city: this.getValue(club, 'city', 'CITY') as string | undefined,
      state: this.getValue(club, 'state', 'STATE') as string | undefined,
      country: this.getValue(club, 'country', 'COUNTRY') as string | undefined,
      score: this.toNullableNumber(this.getValue(club, 'score', 'SCORE')) ?? undefined,
      likes: this.toNullableNumber(this.getValue(club, 'likes', 'LIKES')) ?? undefined,
      category: this.toNullableNumber(this.getValue(club, 'category', 'CATEGORY')) ?? undefined,
      open24Hours: this.toBoolean(this.getValue(club, 'open24Hours', 'OPEN_24_HOURS'), false),
      acceptsCiervoPayments: this.toBoolean(this.getValue(club, 'acceptsCiervoPayments', 'ACCEPTS_CIERVO_PAYMENTS'), true),
      hasDelivery: this.toBoolean(this.getValue(club, 'hasDelivery', 'HAS_DELIVERY'), false),
      requiresReservation: this.toBoolean(this.getValue(club, 'requiresReservation', 'REQUIRES_RESERVATION'), false),
      isFamilyFriendly: this.toBoolean(this.getValue(club, 'isFamilyFriendly', 'IS_FAMILY_FRIENDLY'), false),
      isPetFriendly: this.toBoolean(this.getValue(club, 'isPetFriendly', 'IS_PET_FRIENDLY'), false),
      isAccessible: this.toBoolean(this.getValue(club, 'isAccessible', 'IS_ACCESSIBLE'), false),
      hasParking: this.toBoolean(this.getValue(club, 'hasParking', 'HAS_PARKING'), false),
      identityDocument: this.getValue(club, 'identityDocument', 'IDENTITY_DOCUMENT', 'storagePath') as string | undefined,
      statusId: this.toNullableNumber(this.getValue(club, 'statusId', 'STATUS_ID')) ?? undefined,
      approvalStatus: this.toNullableNumber(this.getValue(club, 'approvalStatus', 'APPROVAL_STATUS')) ?? undefined,
      approvalStatusName: this.getValue(club, 'approvalStatusName', 'APPROVAL_STATUS_NAME') as string | undefined,
      ciervoId: this.getValue(club, 'ciervoId', 'CIERVO_ID') as string | undefined,
      qrCode: this.getValue(club, 'qrCode', 'QR_CODE') as string | undefined,
    };
  }

  isPendingApproval(club: Club): boolean {
    return Number(club.approvalStatus) === this.pendingApprovalStatus;
  }

  private getDocumentPath(club?: Club | BusinessForm): string {
    if (!club) return '';
    return String(this.getValue(club, 'identityDocument', 'IDENTITY_DOCUMENT', 'storagePath', 'documentUrl') ?? '').trim();
  }

  private filterCityList(cities: string[], search: string): string[] {
    const value = this.normalizeSearch(search);
    if (!value) return cities;
    return cities.filter(city => this.normalizeSearch(city).includes(value));
  }

  private normalizeSearch(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  private toNullableNumber(value: unknown): number | null {
    if (value === undefined || value === null || value === '') return null;
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : null;
  }

  private toBoolean(value: unknown, fallback = false): boolean {
    if (value === undefined || value === null || value === '') return fallback;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    const normalized = String(value).trim().toLowerCase();
    if (['true', '1', 'yes', 'si', 'sí'].includes(normalized)) return true;
    if (['false', '0', 'no'].includes(normalized)) return false;
    return fallback;
  }

  private getValue(source: unknown, ...keys: string[]): unknown {
    if (!source || typeof source !== 'object') return undefined;
    const record = source as Record<string, unknown>;
    for (const key of keys) {
      if (record[key] !== undefined && record[key] !== null) return record[key];
    }
    return undefined;
  }

  private extractData(response: { value?: unknown; data?: unknown } | null): unknown {
    if (!response) return null;
    return response.value ?? response.data ?? null;
  }

  private extractBusinessArray(response: unknown): Club[] {
    const candidates = this.collectArrayCandidates(response);
    const firstArray = candidates.find(Array.isArray);
    if (firstArray) return firstArray as Club[];
    return [];
  }

  private collectArrayCandidates(source: unknown): unknown[] {
    if (Array.isArray(source)) return [source];
    if (!source || typeof source !== 'object') return [];

    const record = source as Record<string, unknown>;
    const directKeys = [
      'value',
      'data',
      'items',
      'records',
      'result',
      'results',
      'businesses',
      'clubs',
      'pending',
      'pendingApprovals',
      'approvals',
    ];

    return directKeys.flatMap((key) => this.collectArrayCandidates(record[key]));
  }

  private loadActiveBusinessFallback(originalError: unknown): void {
    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId) {
      this.loading.set(false);
      this.clubList.set([]);
      this.clubListFiltered.set([]);
      return;
    }

    this.#adminBusinessesService.getBusinessById(businessId).subscribe({
      next: (data) => {
        const result = this.normalizeBusiness(this.extractData(data) as Club | null);
        this.loading.set(false);
        const businesses = result ? [result] : [];
        this.clubList.set(businesses);
        this.clubListFiltered.set(businesses);
        if (result) this.selectBusinessForEdit(result);
      },
      error: () => {
        this.loading.set(false);
        const msg = this.#apiErrorService.getErrorMessage(originalError);
        this.error.set(msg);
        this.#alertService.displayError(msg);
      }
    });
  }

  private codeFrom(value: string): string | undefined {
    const code = this.normalizeSearch(value).replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    return code || undefined;
  }
}
