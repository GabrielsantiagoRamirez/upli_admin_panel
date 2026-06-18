import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminBusinessesService } from '../../../core/admin-api/admin-businesses.service';
import { AdminBusiness } from '../../../core/admin-api/admin-business.models';
import { AdminBusinessOwnersService } from '../../../core/admin-api/admin-business-owners.service';
import { BusinessOwner, BusinessOwnerPayload } from '../../../core/admin-api/admin-business-owners.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { AlertService } from '../../../services/alert.service';
import { LOCATIONS } from '../../../shared/data/locations/locations.data';
import { CountryLocation } from '../../../shared/data/locations/locations.models';

@Component({
  selector: 'app-admin-business-owners',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './business-owners.component.html',
  styleUrl: './business-owners.component.scss',
})
export class AdminBusinessOwnersComponent implements OnInit {
  private readonly businessOwnerRoleId = 1;
  private readonly activeStatusId = 1;

  #ownersService = inject(AdminBusinessOwnersService);
  #businessesService = inject(AdminBusinessesService);
  #apiErrorService = inject(ApiErrorService);
  #alertService = inject(AlertService);
  #route = inject(ActivatedRoute);

  loading = signal(false);
  error = signal('');
  owners = signal<BusinessOwner[]>([]);
  ownerOptions = signal<BusinessOwner[]>([]);
  businesses = signal<AdminBusiness[]>([]);
  selectedOwnerId = '';
  assignBusinessId = '';
  assignUserId = '';
  citySearch = '';

  readonly countries: CountryLocation[] = LOCATIONS;

  filters = {
    query: '',
    statusId: '',
    businessId: '',
  };

  payload: BusinessOwnerPayload = this.emptyPayload();
  selectedCountry = () => this.countries.find(country => country.name === this.payload.country);
  availableStates = () => this.selectedCountry()?.states ?? [];
  selectedState = () => this.availableStates().find(state => state.name === this.payload.state);
  availableCities = () => this.selectedState()?.cities ?? [];
  filteredCities = () => this.filterCityList(this.availableCities(), this.citySearch);

  ngOnInit(): void {
    const businessId = this.#route.snapshot.queryParamMap.get('businessId') ?? '';
    if (businessId) {
      this.filters.businessId = businessId;
      this.payload.businessId = businessId;
      this.assignBusinessId = businessId;
    }
    this.loadBusinesses();
    this.loadOwners();
    this.loadOwnerOptions();
  }

  loadOwners(): void {
    this.loading.set(true);
    this.error.set('');
    this.#ownersService.getOwners(this.filters).subscribe({
      next: (response) => {
        this.loading.set(false);
        this.owners.set(this.extractArray(response));
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  saveOwner(): void {
    if (!this.payload.fullName || !this.payload.email) {
      this.#alertService.displayError('Nombre y correo son obligatorios.');
      return;
    }

    this.loading.set(true);
    const ownerPayload = this.toBusinessOwnerPayload(this.payload);
    const request$ = this.selectedOwnerId
      ? this.#ownersService.updateOwner(this.selectedOwnerId, ownerPayload)
      : this.#ownersService.createOwner(ownerPayload);

    request$.subscribe({
      next: (response) => {
        this.loading.set(false);
        if (!this.isSuccessfulResponse(response)) {
          this.#alertService.displayError(response?.message ?? response?.msg ?? 'No se pudo confirmar la creacion del dueño.');
          return;
        }
        if (!this.selectedOwnerId && !this.isConfirmedBusinessOwner(response)) {
          this.#alertService.displayError('El usuario fue creado, pero la respuesta no confirma rol de dueño activo.');
          this.loadOwners();
          this.loadOwnerOptions();
          return;
        }
        this.#alertService.displaySuccess(this.selectedOwnerId ? 'Dueño actualizado.' : 'Dueño creado.');
        this.resetForm();
        this.loadOwners();
        this.loadOwnerOptions();
      },
      error: (err) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  editOwner(owner: BusinessOwner): void {
    this.selectedOwnerId = String(owner.id ?? owner.userId ?? '');
    this.payload = {
      fullName: owner.fullName ?? owner.name ?? '',
      email: owner.email ?? '',
      phone: owner.phone ?? '',
      identityDocument: String(owner.identityDocument ?? owner['document'] ?? ''),
      businessId: owner.businessId,
      statusId: owner.statusId,
      accountKind: 'BusinessUser',
      rolId: this.businessOwnerRoleId,
      roleId: this.businessOwnerRoleId,
      country: owner.country,
      state: owner.state,
      city: owner.city,
    };
  }

  updateStatus(owner: BusinessOwner, statusId: number): void {
    const id = owner.id ?? owner.userId;
    if (!id) return;
    this.loading.set(true);
    this.#ownersService.updateStatus(id, { statusId }).subscribe({
      next: () => {
        this.loading.set(false);
        this.#alertService.displaySuccess('Estado del dueño actualizado.');
        this.loadOwners();
        this.loadOwnerOptions();
      },
      error: (err) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  assignOwner(): void {
    if (!this.assignBusinessId || !this.assignUserId) {
      this.#alertService.displayError('Selecciona un negocio y un dueño.');
      return;
    }

    this.loading.set(true);
    this.#ownersService.assignOwner(this.assignBusinessId, { userId: this.assignUserId }).subscribe({
      next: () => {
        this.loading.set(false);
        this.#alertService.displaySuccess('Dueño asociado al negocio.');
        this.loadOwners();
        this.loadOwnerOptions();
      },
      error: (err) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  changePrimaryOwner(): void {
    if (!this.assignBusinessId || !this.assignUserId) {
      this.#alertService.displayError('Selecciona un negocio y un dueño.');
      return;
    }

    this.loading.set(true);
    this.#ownersService.changePrimaryOwner(this.assignBusinessId, this.assignUserId).subscribe({
      next: () => {
        this.loading.set(false);
        this.#alertService.displaySuccess('Dueño principal actualizado.');
        this.loadOwners();
        this.loadOwnerOptions();
      },
      error: (err) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  resetForm(): void {
    this.selectedOwnerId = '';
    this.payload = this.emptyPayload();
    this.citySearch = '';
  }

  ownerName(owner: BusinessOwner): string {
    return owner.fullName || [owner.name, owner.lastName].filter(Boolean).join(' ') || owner.email || '-';
  }

  onCountryChange(): void {
    this.payload.state = '';
    this.payload.city = '';
    this.citySearch = '';
  }

  onStateChange(): void {
    this.payload.city = '';
    this.citySearch = '';
  }

  private loadBusinesses(): void {
    this.#businessesService.getBusinesses().subscribe({
      next: (response) => {
        const data = response.value ?? response.data ?? [];
        this.businesses.set(Array.isArray(data) ? data as AdminBusiness[] : []);
      },
      error: () => this.businesses.set([]),
    });
  }

  private loadOwnerOptions(): void {
    this.#ownersService.getOwners({ statusId: 1 }).subscribe({
      next: (response) => this.ownerOptions.set(this.extractArray(response)),
      error: () => this.ownerOptions.set([]),
    });
  }

  private emptyPayload(): BusinessOwnerPayload {
    return {
      fullName: '',
      email: '',
      phone: '',
      identityDocument: '',
      password: '',
      businessId: '',
      statusId: this.activeStatusId,
      accountKind: 'BusinessUser',
      rolId: this.businessOwnerRoleId,
      roleId: this.businessOwnerRoleId,
      country: '',
      state: '',
      city: '',
    };
  }

  private filterCityList(cities: string[], search: string): string[] {
    const value = this.normalizeSearch(search);
    if (!value) return cities;
    return cities.filter(city => this.normalizeSearch(city).includes(value));
  }

  private normalizeSearch(value: string): string {
    return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  private extractArray(response: ApiResponse<unknown> | null): BusinessOwner[] {
    const data = response?.value ?? response?.data ?? [];
    if (Array.isArray(data)) return data as BusinessOwner[];
    if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown[] }).items)) {
      return (data as { items: BusinessOwner[] }).items;
    }
    if (data && typeof data === 'object' && Array.isArray((data as { records?: unknown[] }).records)) {
      return (data as { records: BusinessOwner[] }).records;
    }
    if (data && typeof data === 'object' && Array.isArray((data as { result?: unknown[] }).result)) {
      return (data as { result: BusinessOwner[] }).result;
    }
    return [];
  }

  private toBusinessOwnerPayload(payload: BusinessOwnerPayload): BusinessOwnerPayload {
    return {
      ...payload,
      accountKind: 'BusinessUser',
      rolId: this.businessOwnerRoleId,
      roleId: this.businessOwnerRoleId,
      statusId: this.activeStatusId,
    };
  }

  private isSuccessfulResponse(response: ApiResponse<unknown> | null | undefined): boolean {
    return response?.status === true || response?.success === true;
  }

  private isConfirmedBusinessOwner(response: ApiResponse<BusinessOwner> | null | undefined): boolean {
    const owner = response?.value ?? response?.data;
    if (!owner || typeof owner !== 'object') return true;
    const roleId = Number(owner.roleId ?? owner['rolId'] ?? owner['ROL_ID']);
    const statusId = Number(owner.statusId ?? owner['STATUS_ID']);
    return roleId === this.businessOwnerRoleId && statusId === this.activeStatusId;
  }
}
