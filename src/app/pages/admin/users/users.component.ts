import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminUsersService } from '../../../core/admin-api/admin-users.service';
import { AdminUser, AdminUserPayload } from '../../../core/admin-api/admin-users.models';
import { AdminBusinessOwnersService } from '../../../core/admin-api/admin-business-owners.service';
import { BusinessOwnerPayload } from '../../../core/admin-api/admin-business-owners.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { AlertService } from '../../../services/alert.service';
import { LocationCatalogService } from '../../../shared/locations/location-catalog.service';
import { LocationSelectorComponent } from '../../../shared/locations/location-selector/location-selector.component';
import { LocationFields } from '../../../shared/locations/location-value.models';

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, LocationSelectorComponent],
  templateUrl: './users.component.html',
  styleUrl: './users.component.scss',
})
export class AdminUsersComponent implements OnInit {
  private readonly businessOwnerRoleId = 1;
  private readonly businessStaffRoleId = 2;
  private readonly platformAdminRoleId = 3;

  #usersService = inject(AdminUsersService);
  #ownersService = inject(AdminBusinessOwnersService);
  #apiErrorService = inject(ApiErrorService);
  #alertService = inject(AlertService);
  #locationCatalog = inject(LocationCatalogService);

  loading = signal(false);
  error = signal('');
  users = signal<AdminUser[]>([]);
  selectedUserId = '';

  filterLocation: LocationFields = { country: '', state: '', city: '' };
  ownerLocation: LocationFields = { country: '', state: '', city: '' };

  filters = {
    query: '',
    roleId: '',
    statusId: '',
  };

  payload: AdminUserPayload = this.emptyPayload();

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.loading.set(true);
    this.error.set('');
    const apiFilters = {
      ...this.filters,
      country: this.filterLocation.country ? this.#locationCatalog.getCountryName(this.filterLocation.country) : '',
      state: this.filterLocation.state,
      city: this.filterLocation.city,
    };
    this.#usersService.getUsers(apiFilters).subscribe({
      next: (response) => {
        this.loading.set(false);
        this.users.set(this.extractArray(response));
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  saveUser(): void {
    if (!this.payload.email) {
      this.#alertService.displayError('El email es obligatorio.');
      return;
    }
    if (!this.payload.name) {
      this.#alertService.displayError('El nombre es obligatorio.');
      return;
    }
    if (!this.payload.lastName) {
      this.#alertService.displayError('El apellido es obligatorio.');
      return;
    }

    const ownerPayload = this.buildOwnerPayload();

    this.loading.set(true);
    const request$ = this.selectedUserId
      ? this.#ownersService.updateOwner(this.selectedUserId, ownerPayload)
      : this.#ownersService.createOwner(ownerPayload);

    request$.subscribe({
      next: (response) => {
        this.loading.set(false);
        if (response?.status !== true && response?.success !== true) {
          this.#alertService.displayError(response?.message ?? response?.msg ?? 'No se pudo confirmar la creacion del usuario.');
          return;
        }
        this.#alertService.displaySuccess(this.selectedUserId ? 'Usuario actualizado.' : 'Dueño creado correctamente.');
        this.resetForm();
        this.loadUsers();
      },
      error: (err) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  editUser(user: AdminUser): void {
    this.selectedUserId = String(user.id ?? user.userId ?? '');
    const fullName = user.fullName ?? [user.name, user.lastName ?? user.lastname].filter(Boolean).join(' ');
    const fallbackParts = String(fullName ?? '').trim().split(/\s+/);
    const fallbackLastName = fallbackParts.length > 1 ? fallbackParts.slice(1).join(' ') : '';
    this.ownerLocation = this.#locationCatalog.fromApiRecord(user);
    const apiLocation = this.#locationCatalog.toBusinessApi(this.ownerLocation);
    this.payload = {
      fullName,
      name: user.name ?? fallbackParts[0] ?? '',
      lastName: user.lastName ?? user.lastname ?? fallbackLastName,
      lastname: user.lastName ?? user.lastname ?? fallbackLastName,
      email: user.email ?? '',
      phone: user.phone ?? '',
      identityDocument: String(user.identityDocument ?? user['document'] ?? ''),
      roleId: user.roleId,
      accountKind: user.accountKind,
      statusId: user.statusId,
      country: apiLocation.country,
      state: apiLocation.state,
      city: apiLocation.city,
    };
  }

  updateStatus(user: AdminUser, statusId: number): void {
    const id = user.id ?? user.userId;
    if (!id) return;
    this.loading.set(true);
    this.#usersService.updateStatus(id, { statusId }).subscribe({
      next: () => {
        this.loading.set(false);
        this.#alertService.displaySuccess('Estado del usuario actualizado.');
        this.loadUsers();
      },
      error: (err) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  resetForm(): void {
    this.selectedUserId = '';
    this.payload = this.emptyPayload();
    this.ownerLocation = this.#locationCatalog.emptyLocation();
  }

  onFilterLocationChange(next: LocationFields): void {
    this.filterLocation = next;
  }

  onOwnerLocationChange(next: LocationFields): void {
    this.ownerLocation = next;
    const apiLocation = this.#locationCatalog.toBusinessApi(next);
    this.payload.country = apiLocation.country;
    this.payload.state = apiLocation.state;
    this.payload.city = apiLocation.city;
  }

  userName(user: AdminUser): string {
    return user.fullName || [user.name, user.lastName].filter(Boolean).join(' ') || user.email || '-';
  }

  roleLabel(user: AdminUser): string {
    const roleId = Number(user.roleId);
    const businessRoleId = Number(user.businessRoleId ?? user.rolId);
    const accountKind = String(user.accountKind ?? '');
    if (roleId === this.platformAdminRoleId || accountKind === 'PlatformAdmin') return 'Superadministrador';
    if (
      accountKind === 'BusinessOwner' ||
      accountKind === 'BusinessUser' ||
      roleId === this.businessOwnerRoleId ||
      businessRoleId === this.businessOwnerRoleId
    ) return 'Dueño';
    if (accountKind === 'BusinessStaff' || roleId === this.businessStaffRoleId || businessRoleId === this.businessStaffRoleId) return 'Personal';
    return 'Usuario';
  }

  private emptyPayload(): AdminUserPayload {
    return {
      fullName: '',
      name: '',
      lastName: '',
      email: '',
      phone: '',
      identityDocument: '',
      password: '',
      rolId: this.businessOwnerRoleId,
      roleId: this.businessOwnerRoleId,
      accountKind: 'BusinessOwner',
      statusId: 1,
      country: '',
      state: '',
      city: '',
    };
  }

  private buildOwnerPayload(): BusinessOwnerPayload {
    const name = String(this.payload.name ?? '').trim();
    const lastName = String(this.payload.lastName ?? this.payload.lastname ?? '').trim();
    const fullName = [name, lastName].filter(Boolean).join(' ');
    const document = String(this.payload.identityDocument ?? this.payload.document ?? '').trim();
    const apiLocation = this.#locationCatalog.toBusinessApi(this.ownerLocation);

    return {
      ...this.payload,
      fullName,
      name,
      lastName,
      lastname: lastName,
      identityDocument: document,
      document,
      country: apiLocation.country,
      state: apiLocation.state,
      city: apiLocation.city,
    };
  }

  private extractArray(response: ApiResponse<AdminUser[]> | AdminUser[] | null | undefined): AdminUser[] {
    if (!response) return [];
    if (Array.isArray(response)) return response;
    const value = response.value ?? response.data;
    if (Array.isArray(value)) return value;
    if (value && typeof value === 'object' && Array.isArray((value as { items?: AdminUser[] }).items)) {
      return (value as { items: AdminUser[] }).items;
    }
    return [];
  }
}
