import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AdminBusinessStaffService } from '../../../core/admin-api/admin-business-staff.service';
import { BusinessStaff, BusinessStaffPayload } from '../../../core/admin-api/admin-business-staff.models';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';

@Component({
  selector: 'app-admin-staff-detail',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './staff-detail.component.html',
  styleUrl: './staff-detail.component.scss',
})
export class AdminStaffDetailComponent implements OnInit {
  #route = inject(ActivatedRoute);
  #staffService = inject(AdminBusinessStaffService);
  #apiErrorService = inject(ApiErrorService);
  #alertService = inject(AlertService);
  #sessionService = inject(AdminSessionService);
  #location = inject(Location);
  #router = inject(Router);

  id = '';
  businessId = '';
  loading = signal(false);
  error = signal('');
  staff = signal<BusinessStaff | null>(null);
  payload: BusinessStaffPayload = { email: '' };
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
  ];
  permissionOptions = signal(this.defaultPermissionOptions);
  isSuperAdmin = () => this.#sessionService.isSuperAdmin();

  ngOnInit(): void {
    this.id = this.#route.snapshot.paramMap.get('id') ?? '';
    this.businessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#route.snapshot.queryParamMap.get('businessId') ?? '';
    this.loadPermissionCatalog();
    this.loadStaff();
  }

  private loadPermissionCatalog(): void {
    this.#staffService.getStaffPermissionCatalog().subscribe({
      next: response => {
        const options = this.normalizePermissionCatalog(response.value ?? response.data ?? []);
        if (options.length) this.permissionOptions.set(options);
      },
      error: () => this.permissionOptions.set(this.defaultPermissionOptions),
    });
  }

  loadStaff(): void {
    this.loading.set(true);
    this.error.set('');
    this.#staffService.getStaffById(this.id).subscribe({
      next: (response) => {
        this.loading.set(false);
        const staff = (response.value ?? response.data ?? null) as BusinessStaff | null;
        this.staff.set(staff);
        this.payload = {
          fullName: staff?.fullName ?? staff?.name ?? '',
          email: staff?.email ?? '',
          phone: staff?.phone ?? '',
          businessId: staff?.businessId,
          statusId: staff?.statusId,
          permissions: this.normalizePermissions(staff),
          permissionsJson: JSON.stringify(this.normalizePermissions(staff)),
        };
      },
      error: (err) => {
        this.loadStaffFromBusiness(err);
      },
    });
  }

  staffName(): string {
    const staff = this.staff();
    return staff?.fullName || [staff?.name, staff?.lastName].filter(Boolean).join(' ') || staff?.email || '-';
  }

  businessLabel(): string {
    const staff = this.staff();
    return staff?.businessName || String(staff?.businessId ?? (this.businessId || '-'));
  }

  save(): void {
    if (this.isSuperAdmin()) return;
    this.loading.set(true);
    const permissions = this.selectedPermissions();
    const payload = {
      ...this.payload,
      permissions,
      permissionsJson: JSON.stringify(permissions),
    };
    const request$ = this.businessId
      ? this.#staffService.updateBusinessStaff(this.businessId, this.id, payload)
      : this.#staffService.updateStaff(this.id, payload);
    request$.subscribe({
      next: () => {
        this.loading.set(false);
        this.#alertService.displaySuccess('Personal actualizado.');
        this.loadStaff();
      },
      error: (err) => {
        this.loading.set(false);
        this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  goBack(): void {
    if (window.history.length > 1) {
      this.#location.back();
      return;
    }
    this.#router.navigate([this.businessId ? `/owner/businesses/${this.businessId}/staff` : '/admin/staff']);
  }

  isPermissionSelected(permission: string): boolean {
    return this.selectedPermissions().includes(permission);
  }

  togglePermission(permission: string): void {
    if (this.isSuperAdmin()) return;
    const permissions = new Set(this.selectedPermissions());
    if (permissions.has(permission)) {
      permissions.delete(permission);
    } else {
      permissions.add(permission);
    }
    this.payload.permissions = Array.from(permissions);
    this.payload.permissionsJson = JSON.stringify(this.payload.permissions);
  }

  selectedPermissions(): string[] {
    return this.cleanPermissions(this.payload.permissions ?? []);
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

  private loadStaffFromBusiness(originalError: unknown): void {
    if (!this.businessId) {
      this.loading.set(false);
      this.error.set(this.#apiErrorService.getErrorMessage(originalError));
      return;
    }

    this.#staffService.getBusinessStaff(this.businessId).subscribe({
      next: (response) => {
        this.loading.set(false);
        const data = response.value ?? response.data ?? [];
        const items = Array.isArray(data) ? data as BusinessStaff[] : [];
        const staff = items.find(item => String(item.id ?? item.userId ?? '') === String(this.id)) ?? null;
        if (!staff) {
          this.error.set('No se encontro el staff solicitado para este negocio.');
          return;
        }
        this.staff.set(staff);
        this.payload = {
          fullName: staff.fullName ?? staff.name ?? '',
          email: staff.email ?? '',
          phone: staff.phone ?? '',
          businessId: staff.businessId ?? this.businessId,
          statusId: staff.statusId,
          permissions: this.normalizePermissions(staff),
          permissionsJson: JSON.stringify(this.normalizePermissions(staff)),
        };
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(this.#apiErrorService.getErrorMessage(err || originalError));
      },
    });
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
}
