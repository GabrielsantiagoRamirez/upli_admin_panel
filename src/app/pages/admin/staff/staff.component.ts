import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminBusinessesService } from '../../../core/admin-api/admin-businesses.service';
import { BusinessMembershipContextService } from '../../../core/admin-api/business-membership-context.service';
import { AdminApiErrorHandler } from '../../../core/admin-api/admin-api-error.handler';
import { AdminBusiness } from '../../../core/admin-api/admin-business.models';
import { AdminBusinessStaffService } from '../../../core/admin-api/admin-business-staff.service';
import { BusinessStaff, BusinessStaffPayload } from '../../../core/admin-api/admin-business-staff.models';
import { BusinessStaffRoleTemplate } from '../../../core/admin-api/admin-enabled-modules.models';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { catchError, of } from 'rxjs';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { AlertService } from '../../../services/alert.service';

@Component({
  selector: 'app-admin-staff',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './staff.component.html',
  styleUrl: './staff.component.scss',
})
export class AdminStaffComponent implements OnInit {
  private readonly businessStaffRoleId = 2;
  readonly staffRoleFallback: BusinessStaffRoleTemplate[] = [
    { roleId: 1, code: 'GeneralAdmin', label: 'Administrador general', defaultPermissions: [] },
    { roleId: 2, code: 'Manager', label: 'Gerente', defaultPermissions: [] },
    { roleId: 3, code: 'Supervisor', label: 'Supervisor', defaultPermissions: [] },
    { roleId: 4, code: 'Cashier', label: 'Cajero', defaultPermissions: ['payments.view', 'payments.capture', 'qr.scan', 'qr.validate', 'qr.redeem', 'orders.view', 'orders.update'] },
  ];
  readonly defaultPermissionOptions = [
    { group: 'Servicios', items: [
      { value: 'services.view', label: 'Ver' },
      { value: 'services.create', label: 'Crear' },
      { value: 'services.edit', label: 'Editar' },
    ] },
    { group: 'Eventos', items: [
      { value: 'events.view', label: 'Ver' },
      { value: 'events.create', label: 'Crear' },
      { value: 'events.edit', label: 'Editar' },
      { value: 'bookingOptions.view', label: 'Ver opciones de reserva' },
      { value: 'bookingOptions.create', label: 'Crear opciones de reserva' },
      { value: 'bookingOptions.edit', label: 'Editar opciones de reserva' },
      { value: 'bookingOptions.delete', label: 'Eliminar opciones de reserva' },
    ] },
    { group: 'Reservas', items: [
      { value: 'bookings.view', label: 'Ver' },
      { value: 'bookings.create', label: 'Crear' },
      { value: 'bookings.edit', label: 'Editar' },
      { value: 'bookings.confirm', label: 'Confirmar' },
      { value: 'bookings.attend', label: 'Marcar asistencia' },
      { value: 'bookings.noShow', label: 'Marcar inasistencia' },
    ] },
    { group: 'Pagos', items: [
      { value: 'payments.view', label: 'Ver' },
      { value: 'payments.pin', label: 'Cobro con PIN' },
      { value: 'payments.capture', label: 'Capturar pago' },
      { value: 'payments.manage', label: 'Gestionar pagos' },
    ] },
    { group: 'Chat', items: [
      { value: 'chat.view', label: 'Ver' },
      { value: 'chat.edit', label: 'Responder y cerrar' },
    ] },
    { group: 'Promociones', items: [
      { value: 'promotions.view', label: 'Ver' },
      { value: 'promotions.create', label: 'Crear' },
      { value: 'promotions.edit', label: 'Editar' },
    ] },
    { group: 'Descuentos', items: [
      { value: 'discounts.view', label: 'Ver' },
      { value: 'discounts.create', label: 'Crear' },
      { value: 'discounts.edit', label: 'Editar' },
    ] },
    { group: 'Productos', items: [
      { value: 'products.view', label: 'Ver' },
      { value: 'products.create', label: 'Crear' },
      { value: 'products.edit', label: 'Editar' },
    ] },
    { group: 'Ads', items: [
      { value: 'ads.view', label: 'Ver' },
      { value: 'ads.create', label: 'Crear' },
      { value: 'ads.edit', label: 'Editar' },
    ] },
    { group: 'Bonos', items: [
      { value: 'bonuses.view', label: 'Ver' },
      { value: 'bonuses.create', label: 'Crear' },
      { value: 'bonuses.edit', label: 'Editar' },
    ] },
    { group: 'Operacion QR / Scanner', items: [
      { value: 'qr.scan', label: 'Escanear QR' },
      { value: 'qr.validate', label: 'Validar QR' },
      { value: 'qr.redeem', label: 'Redimir QR' },
      { value: 'events.checkin', label: 'Registrar entrada eventos' },
      { value: 'tickets.validate', label: 'Validar tickets' },
      { value: 'benefits.redeem', label: 'Redimir beneficios' },
      { value: 'giftcards.redeem', label: 'Redimir gift cards' },
      { value: 'bookings.validate', label: 'Validar reservas' },
    ] },
  ];

  #staffService = inject(AdminBusinessStaffService);
  #businessesService = inject(AdminBusinessesService);
  #sessionService = inject(AdminSessionService);
  #membershipContext = inject(BusinessMembershipContextService);
  #apiErrorHandler = inject(AdminApiErrorHandler);
  #businessContext = inject(BusinessContextService);
  #apiErrorService = inject(ApiErrorService);
  #alertService = inject(AlertService);
  #route = inject(ActivatedRoute);

  loading = signal(false);
  error = signal('');
  staff = signal<BusinessStaff[]>([]);
  allStaff = signal<BusinessStaff[]>([]);
  businesses = signal<AdminBusiness[]>([]);
  permissionOptions = signal(this.defaultPermissionOptions);
  staffRoles = signal<BusinessStaffRoleTemplate[]>(this.staffRoleFallback);
  selectedStaffId = '';

  filters = {
    query: '',
    statusId: '',
    businessId: '',
  };

  payload: BusinessStaffPayload = this.emptyPayload();

  isSuperAdmin = () => this.#sessionService.isSuperAdmin();
  canManageStaff = () => !this.isSuperAdmin();
  canCreateStaff = () => !this.selectedStaffId && this.canManageStaff() && this.#membershipContext.canCreateResource('staff');

  ngOnInit(): void {
    const queryBusinessId = this.#route.snapshot.queryParamMap.get('businessId') ?? '';
    const routeBusinessId = this.#route.snapshot.paramMap.get('businessId') ?? '';
    this.filters.businessId = queryBusinessId || routeBusinessId || this.#businessContext.activeBusinessId();
    if (!this.isSuperAdmin() && this.filters.businessId) {
      this.#businessContext.setSelectedBusinessId(this.filters.businessId);
    }
    this.payload.businessId = this.filters.businessId;
    this.loadPermissionCatalog();
    this.loadStaffRoles();
    if (this.isSuperAdmin()) this.loadBusinesses();
    if (this.filters.businessId || !this.isSuperAdmin()) this.loadStaff();
  }

  loadStaff(): void {
    this.syncBusinessContext();
    const activeBusinessId = this.isSuperAdmin()
      ? this.filters.businessId
      : this.#businessContext.activeBusinessId();

    if (!activeBusinessId) {
      this.allStaff.set([]);
      this.staff.set([]);
      this.error.set(this.isSuperAdmin() ? 'Selecciona un negocio para ver su personal.' : 'No se encontro un negocio asociado a la sesion.');
      return;
    }

    this.loading.set(true);
    this.error.set('');
    this.#staffService.getBusinessStaff(activeBusinessId).subscribe({
      next: (response) => {
        this.loading.set(false);
        this.allStaff.set(this.extractArray(response));
        this.applyStaffFilters();
      },
      error: (err) => {
        this.loading.set(false);
        if ([403, 404].includes(Number(err?.status ?? 0))) {
          this.allStaff.set([]);
          this.staff.set([]);
          this.error.set('');
          return;
        }
        this.error.set(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  saveStaff(): void {
    if (!this.canManageStaff()) return;
    if (!this.selectedStaffId && !this.canCreateStaff()) {
      this.#alertService.displayError('No puedes agregar más personal con tu plan actual.');
      return;
    }
    const businessId = this.#businessContext.activeBusinessId();

    if (!businessId) {
      this.#alertService.displayError('No se encontro un negocio asociado a la sesion.');
      return;
    }
    if (!this.payload.email) {
      this.#alertService.displayError('El email es obligatorio.');
      return;
    }

    this.loading.set(true);
    const roleId = Number(this.payload.businessStaffRole ?? this.payload.roleId ?? this.businessStaffRoleId);
    const payload = {
      ...this.payload,
      businessId,
      businessStaffRole: roleId,
      rolId: roleId,
      roleId: roleId,
      permissions: this.selectedPermissions(),
      permissionsJson: this.permissionsJson(),
    };
    const request$ = this.selectedStaffId
      ? this.#staffService.updateBusinessStaff(businessId, this.selectedStaffId, payload)
      : this.#staffService.createBusinessStaff(businessId, payload);

    request$.subscribe({
      next: () => {
        this.loading.set(false);
        this.#alertService.displaySuccess(this.selectedStaffId ? 'Personal actualizado.' : 'Personal creado/asociado.');
        this.resetForm();
        this.loadStaff();
      },
      error: (err) => {
        this.loading.set(false);
        this.#apiErrorHandler.fail(err);
      },
    });
  }

  editStaff(staff: BusinessStaff): void {
    if (!this.canManageStaff()) return;
    this.selectedStaffId = String(staff.id ?? staff.userId ?? '');
    this.payload = {
      fullName: staff.fullName ?? staff.name ?? '',
      email: staff.email ?? '',
      phone: staff.phone ?? '',
      businessId: staff.businessId ?? this.filters.businessId,
      statusId: staff.statusId,
      businessStaffRole: Number(staff['businessStaffRole'] ?? staff.roleId ?? this.businessStaffRoleId),
      roleId: Number(staff['businessStaffRole'] ?? staff.roleId ?? this.businessStaffRoleId),
      branchId: staff['branchId'] as number | string | null | undefined,
      permissions: this.normalizePermissions(staff),
      permissionsJson: JSON.stringify(this.normalizePermissions(staff)),
    };
  }

  onStaffRoleChange(): void {
    const roleId = Number(this.payload.businessStaffRole ?? 0);
    const role = this.staffRoles().find(item => Number(item.roleId) === roleId);
    const defaults = role?.defaultPermissions ?? role?.permissions ?? [];
    if (Array.isArray(defaults) && defaults.length) {
      this.payload.permissions = [...defaults];
    }
    this.payload.roleId = roleId;
    this.payload.rolId = roleId;
  }

  updateStatus(staff: BusinessStaff, statusId: number): void {
    if (!this.canManageStaff()) return;
    const id = staff.id ?? staff.userId;
    const businessId = staff.businessId ?? this.#businessContext.activeBusinessId();
    if (!id || !businessId) return;
    this.loading.set(true);
    this.#staffService.updateBusinessStaffStatus(businessId, id, { statusId }).subscribe({
      next: () => {
        this.loading.set(false);
        this.#alertService.displaySuccess('Estado del staff actualizado.');
        this.loadStaff();
      },
      error: (err) => {
        this.loading.set(false);
        this.#apiErrorHandler.fail(err);
      },
    });
  }

  savePermissions(staff: BusinessStaff): void {
    if (!this.canManageStaff()) return;
    const id = staff.id ?? staff.userId;
    const businessId = staff.businessId ?? this.#businessContext.activeBusinessId();
    if (!id || !businessId) return;
    const permissions = this.selectedPermissions();
    this.loading.set(true);
    this.#staffService.updateBusinessStaffPermissions(businessId, id, permissions).subscribe({
      next: () => {
        this.loading.set(false);
        this.#alertService.displaySuccess('Permisos actualizados.');
        this.loadStaff();
      },
      error: (err) => {
        this.loading.set(false);
        this.#apiErrorHandler.fail(err);
      },
    });
  }

  resetForm(): void {
    this.selectedStaffId = '';
    this.payload = this.emptyPayload();
    this.payload.businessId = this.#businessContext.activeBusinessId();
  }

  staffName(staff: BusinessStaff): string {
    return staff.fullName || [staff.name, staff.lastName].filter(Boolean).join(' ') || staff.email || '-';
  }

  businessName(businessId: string | number | undefined): string {
    if (!businessId) return '-';
    return this.businesses().find(item => String(item.id) === String(businessId))?.name ?? String(businessId);
  }

  applyStaffFilters(): void {
    this.staff.set(this.applyLocalFilters(this.allStaff()));
  }

  isPermissionSelected(permission: string): boolean {
    return this.selectedPermissions().includes(permission);
  }

  togglePermission(permission: string): void {
    const permissions = new Set(this.selectedPermissions());
    if (permissions.has(permission)) {
      permissions.delete(permission);
    } else {
      permissions.add(permission);
    }
    this.payload.permissions = Array.from(permissions);
  }

  selectedPermissions(): string[] {
    return (this.payload.permissions ?? []).map(permission => permission.trim()).filter(Boolean);
  }

  private syncBusinessContext(): void {
    if (this.filters.businessId) {
      this.#businessContext.setSelectedBusinessId(this.filters.businessId);
    }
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

  staffDetailLink(item: BusinessStaff): unknown[] {
    const id = item.id ?? item.userId;
    if (this.isSuperAdmin()) return ['/admin/staff', id];
    const businessId = item.businessId ?? this.#businessContext.activeBusinessId();
    return ['/owner/businesses', businessId, 'staff', id];
  }

  staffDetailQueryParams(item: BusinessStaff): Record<string, string | number> | null {
    if (!this.isSuperAdmin()) return null;
    const businessId = item.businessId ?? this.filters.businessId;
    return businessId ? { businessId } : null;
  }

  private loadPermissionCatalog(): void {
    this.#staffService.getStaffPermissionCatalog().pipe(
      catchError(() => this.#staffService.getStaffPermissionCatalogLegacy().pipe(catchError(() => of(null)))),
    ).subscribe({
      next: (response) => {
        if (!response) {
          this.permissionOptions.set(this.defaultPermissionOptions);
          return;
        }
        const data = response.value ?? response.data ?? [];
        const options = this.normalizePermissionCatalog(data);
        if (options.length) this.permissionOptions.set(options);
      },
      error: () => this.permissionOptions.set(this.defaultPermissionOptions),
    });
  }

  private loadStaffRoles(): void {
    const businessId = this.filters.businessId || this.#businessContext.activeBusinessId();
    if (!businessId) {
      this.staffRoles.set(this.staffRoleFallback);
      return;
    }
    this.#staffService.getBusinessStaffRoles(businessId).subscribe({
      next: (response) => {
        const data = response.value ?? response.data ?? [];
        const roles = Array.isArray(data) ? data as BusinessStaffRoleTemplate[] : [];
        this.staffRoles.set(roles.length ? roles : this.staffRoleFallback);
      },
      error: () => this.staffRoles.set(this.staffRoleFallback),
    });
  }

  private emptyPayload(): BusinessStaffPayload {
    return {
      fullName: '',
      email: '',
      phone: '',
      password: '',
      businessId: '',
      statusId: 1,
      businessStaffRole: this.businessStaffRoleId,
      rolId: this.businessStaffRoleId,
      roleId: this.businessStaffRoleId,
      branchId: null,
      permissions: [],
      permissionsJson: '[]',
    };
  }

  private permissionsJson(): string {
    return JSON.stringify(this.selectedPermissions());
  }

  private normalizePermissions(staff: BusinessStaff | null | undefined): string[] {
    const source = staff?.permissions?.length ? staff.permissions : staff?.permissionsJson;
    if (Array.isArray(source)) return this.cleanPermissions(source);
    if (typeof source !== 'string' || !source.trim()) return [];

    try {
      const parsed = JSON.parse(source) as unknown;
      if (Array.isArray(parsed)) return this.cleanPermissions(parsed);
    } catch {
      return this.cleanPermissions(source.split(','));
    }
    return [];
  }

  private cleanPermissions(values: unknown[]): string[] {
    const allowed = new Set(this.permissionOptions().flatMap(group => group.items.map(item => item.value)));
    return values
      .map(value => String(value).trim())
      .filter(value => allowed.has(value));
  }

  private normalizePermissionCatalog(data: unknown): typeof this.defaultPermissionOptions {
    if (data && typeof data === 'object' && Array.isArray((data as { groups?: unknown[] }).groups)) {
      return ((data as { groups: Array<{ group?: string; items?: Array<{ value?: string; label?: string; code?: string; description?: string }> }> }).groups)
        .map(group => ({
          group: String(group.group ?? 'Permisos'),
          items: (group.items ?? [])
            .map(item => ({
              value: String(item.value ?? item.code ?? '').trim(),
              label: String(item.label ?? item.description ?? item.value ?? item.code ?? '').trim(),
            }))
            .filter(item => item.value),
        }))
        .filter(group => group.items.length);
    }

    const items = Array.isArray(data)
      ? data
      : data && typeof data === 'object' && Array.isArray((data as { items?: unknown[] }).items)
        ? (data as { items: unknown[] }).items
        : [];
    if (!items.length) return [];
    const groups = new Map<string, Array<{ value: string; label: string }>>();
    items.forEach(item => {
      const record = item as Record<string, unknown>;
      const value = String(record['value'] ?? record['code'] ?? record['name'] ?? '').trim();
      if (!value) return;
      const group = String(record['group'] ?? value.split('.')[0] ?? 'Permisos');
      const label = String(record['label'] ?? record['description'] ?? value.split('.')[1] ?? value);
      groups.set(group, [...(groups.get(group) ?? []), { value, label }]);
    });
    return Array.from(groups.entries()).map(([group, items]) => ({ group, items }));
  }

  private applyLocalFilters(items: BusinessStaff[]): BusinessStaff[] {
    const query = this.filters.query.trim().toLowerCase();
    const statusId = this.filters.statusId;
    return items.filter(item => {
      const matchesQuery = !query
        || this.staffName(item).toLowerCase().includes(query)
        || item.email?.toLowerCase().includes(query)
        || String(item.id ?? item.userId ?? '').includes(query);
      const matchesStatus = !statusId || String(item.statusId ?? '') === String(statusId);
      return matchesQuery && matchesStatus;
    });
  }

  private extractArray(response: ApiResponse<unknown> | null): BusinessStaff[] {
    const data = response?.value ?? response?.data ?? [];
    if (Array.isArray(data)) return data as BusinessStaff[];
    if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown[] }).items)) {
      return (data as { items: BusinessStaff[] }).items;
    }
    return [];
  }
}
