import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AdminBookingsService } from '../../../core/admin-api/admin-bookings.service';
import { AdminBooking, BookingFilters, BookingOption, BookingStatus, CreateBookingOptionRequest, CreateBookingRequest, CreateDirectReservationRequest, ReservableOption, ResolvedClient } from '../../../core/admin-api/admin-bookings.models';
import { extractApiPaged } from '../../../core/admin-api/admin-list.util';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';
import { BusinessMembershipContextService } from '../../../core/admin-api/business-membership-context.service';
import { AdminApiErrorHandler } from '../../../core/admin-api/admin-api-error.handler';
import { CiervoQrResultCardComponent } from '../../../shared/ciervo-qr-result-card/ciervo-qr-result-card.component';
import { AdminEntitySearchComponent, EntitySearchSelection } from '../../../shared/admin-entity-search/admin-entity-search.component';

@Component({ selector: 'app-admin-bookings', standalone: true, imports: [CommonModule, FormsModule, CiervoQrResultCardComponent, AdminEntitySearchComponent], templateUrl: './bookings.component.html', styleUrl: './bookings.component.scss' })
export class AdminBookingsComponent implements OnInit {
  #api = inject(AdminBookingsService); #errors = inject(ApiErrorService); #alerts = inject(AlertService);
  #apiErrorHandler = inject(AdminApiErrorHandler);
  #membershipContext = inject(BusinessMembershipContextService);
  #context = inject(BusinessContextService); #session = inject(AdminSessionService); #route = inject(ActivatedRoute);
  selectedBusinessId = ''; loading = signal(false); error = signal(''); bookings = signal<AdminBooking[]>([]); selectedBooking = signal<AdminBooking|null>(null);
  totalPages = signal(1);
  resolvedClient = signal<ResolvedClient|null>(null); bookingOptions = signal<BookingOption[]>([]);
  reservableOptions = signal<ReservableOption[]>([]);
  filters: BookingFilters = { code: '', client: '', phone: '', status: '', date: '' }; ciervoCode = ''; eventForOptions = ''; reason = '';
  adminBusinessId = '';
  adminPage = 1;
  adminPageSize = 20;
  createPayload: CreateBookingRequest = this.emptyBooking(); optionPayload: CreateBookingOptionRequest = this.emptyOption();
  directPayload: CreateDirectReservationRequest = this.emptyDirectReservation();
  readonly statuses: BookingStatus[] = ['pending','confirmed','rejected','cancelled','completed','Pending','Confirmed','Rejected','Cancelled','Attended','NoShow'];
  isSuperAdmin = () => this.#session.isSuperAdmin(); isStaff = () => this.#session.isBusinessStaff();
  canView = () => !this.isStaff() || this.#session.hasPermission('bookings.view');
  canCreate = () => !this.isSuperAdmin() && this.#membershipContext.canCreateForStaff('bookings', !this.isStaff() || this.#session.hasPermission('bookings.create'));
  canEdit = () => !this.isStaff() || this.#session.hasPermission('bookings.edit');
  canViewOptions = () => !this.isStaff() || this.#session.hasPermission('bookingOptions.view') || this.#session.hasPermission('events.view');
  canCreateOptions = () => !this.isSuperAdmin() && (!this.isStaff() || this.#session.hasPermission('bookingOptions.create') || this.#session.hasPermission('events.create'));

  ngOnInit(): void { this.selectedBusinessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#context.activeBusinessId(); if (this.isSuperAdmin() || this.selectedBusinessId) { this.loadBookings(); if (!this.isSuperAdmin()) this.loadReservableOptions(); } }
  onBusinessPicked(selection: EntitySearchSelection): void { this.adminBusinessId = selection.id ?? ''; this.selectedBusinessId = this.adminBusinessId; }
  businessId(): string { return this.selectedBusinessId || this.#context.activeBusinessId(); }
  loadBookings(page = this.adminPage): void {
    if (!this.canView()) return this.fail('No tienes permiso bookings.view para consultar reservas.');
    const id = this.businessId();
    if (!this.isSuperAdmin() && !id) return this.fail('Selecciona un negocio para consultar reservas.');
    if (id) this.#context.setSelectedBusinessId(id);
    this.loading.set(true);
    this.error.set('');
    this.adminPage = page;
    const request$ = this.isSuperAdmin()
      ? this.#api.getAdminBookings({
          businessId: this.adminBusinessId || undefined,
          status: this.filters.status || undefined,
          date: this.filters.date || undefined,
          page: this.adminPage,
          pageSize: this.adminPageSize,
        })
      : this.#api.getBookings(id, this.filters);
    request$.subscribe({
      next: r => {
        this.loading.set(false);
        if (r.status === false) return this.fail(r.msg ?? 'No se pudieron cargar las reservas.');
        if (this.isSuperAdmin()) {
          const paged = extractApiPaged<AdminBooking>(r);
          this.bookings.set(paged.items);
          this.totalPages.set(Math.max(1, paged.totalPages));
          return;
        }
        this.bookings.set(Array.isArray(r.value) ? r.value : []);
        this.totalPages.set(1);
      },
      error: e => this.requestError(e),
    });
  }
  searchCode(): void { const code = this.filters.code?.trim(); if (!code) return; this.loading.set(true); this.#api.getByCode(code).subscribe({ next: r => { this.loading.set(false); if (!r.value || r.status === false) return this.fail(r.msg ?? 'Reserva no encontrada.'); this.bookings.set([r.value]); this.selectedBooking.set(r.value); }, error: e => this.requestError(e) }); }
  resolveClient(): void { const id = this.businessId(); if (!id || !this.ciervoCode.trim()) return; this.loading.set(true); this.#api.resolveClient(id, this.ciervoCode.trim()).subscribe({ next: r => { this.loading.set(false); this.resolvedClient.set(r.value ?? null); const userId = r.value?.clientUserId ?? r.value?.userId; if (userId) this.createPayload.clientUserId = userId; }, error: e => this.requestError(e) }); }
  createBooking(): void { const id = this.businessId(); if (!id || !this.canCreate()) return; this.loading.set(true); const payload = { ...this.createPayload, bookingDate: new Date(this.createPayload.bookingDate).toISOString() }; this.#api.create(id, payload).subscribe({ next: r => { this.loading.set(false); if (!r.value || r.status === false) return this.fail(r.msg ?? 'No se pudo crear la reserva.'); this.#alerts.displaySuccess(`Reserva ${r.value.publicCode} creada.`); this.selectedBooking.set(r.value); this.createPayload = this.emptyBooking(); this.loadBookings(); }, error: e => this.requestError(e) }); }
  createDirectReservation(): void { const id = this.businessId(); if (!id || !this.canCreate()) return; this.loading.set(true); this.#api.createDirectReservation(id, this.directPayload).subscribe({ next: r => { this.loading.set(false); if (!r.value || r.status === false) return this.fail(r.msg ?? 'No se pudo crear la reserva directa.'); this.#alerts.displaySuccess(`Reserva ${r.value.publicCode ?? ''} creada.`.trim()); this.selectedBooking.set(r.value); this.directPayload = this.emptyDirectReservation(); this.loadBookings(); }, error: e => this.requestError(e) }); }
  transition(booking: AdminBooking, action: 'confirm'|'reject'|'cancel'|'attend'|'no-show'): void { const id = this.businessId(); if ((!this.isSuperAdmin() && !id) || !this.canAction(action) || !confirm(`Confirmar accion ${this.actionLabel(action)} para ${booking.publicCode}.`)) return; this.loading.set(true); const adminStatus = ({ confirm: 'Confirmed', reject: 'Rejected', attend: 'Attended', 'no-show': 'NoShow' } as Record<string, string>)[action]; const request$ = this.isSuperAdmin() ? this.#api.updateAdminBookingStatus(booking.id, adminStatus) : this.#api.transition(id, booking.id, action, { reason: this.reason.trim() || undefined }); request$.subscribe({ next: r => { this.loading.set(false); if (r.status === false) return this.fail(r.msg ?? 'No se pudo cambiar el estado.'); this.reason = ''; this.#alerts.displaySuccess('Estado de reserva actualizado.'); this.loadBookings(); }, error: e => this.requestError(e) }); }
  setDirectStatus(booking: AdminBooking, status: 'pending'|'confirmed'|'rejected'|'cancelled'|'completed'): void { const id = this.businessId(); if ((!this.isSuperAdmin() && !id) || (this.isSuperAdmin() && status === 'cancelled') || !this.canEdit() || !confirm(`Cambiar estado a ${this.statusLabel(status)} para ${booking.publicCode}.`)) return; this.loading.set(true); const adminStatus = ({ pending: 'Pending', confirmed: 'Confirmed', rejected: 'Rejected', completed: 'Attended' } as Record<string, string>)[status]; const request$ = this.isSuperAdmin() ? this.#api.updateAdminBookingStatus(booking.id, adminStatus) : this.#api.updateReservationStatus(id, booking.id, status, { reason: this.reason.trim() || undefined }); request$.subscribe({ next: r => { this.loading.set(false); if (r.status === false) return this.fail(r.msg ?? 'No se pudo cambiar el estado.'); this.reason = ''; this.#alerts.displaySuccess('Estado de reserva actualizado.'); this.loadBookings(); }, error: e => this.requestError(e) }); }
  loadReservableOptions(): void { const id = this.businessId(); if (!id || !this.canViewOptions()) return; this.#api.getReservableOptions(id).subscribe({ next: r => { if (r.status !== false) this.reservableOptions.set(r.value ?? []); }, error: () => this.reservableOptions.set([]) }); }
  loadOptions(): void { if (!this.eventForOptions || !this.canViewOptions()) return; this.#api.getBookingOptions(this.eventForOptions).subscribe({ next: r => this.bookingOptions.set(r.value ?? []), error: e => this.requestError(e) }); }
  createOption(): void { const id = this.businessId(); if (!id || !this.eventForOptions || !this.canCreateOptions()) return; this.#api.createBookingOption(id, this.eventForOptions, this.optionPayload).subscribe({ next: r => { if (r.status === false) return this.fail(r.msg ?? 'No se pudo crear la opcion.'); this.#alerts.displaySuccess('Opcion de reserva creada.'); this.optionPayload = this.emptyOption(); this.loadOptions(); }, error: e => this.requestError(e) }); }
  actions(status: BookingStatus): Array<'confirm'|'reject'|'cancel'|'attend'|'no-show'> { const normalized = String(status).toLowerCase(); const valid: Array<'confirm'|'reject'|'cancel'|'attend'|'no-show'> = normalized === 'pending' ? ['confirm','reject','cancel'] : normalized === 'confirmed' ? ['attend','no-show','cancel'] : []; return valid.filter(action => this.canAction(action)); }
  canAction(action: 'confirm'|'reject'|'cancel'|'attend'|'no-show'): boolean { if (this.isSuperAdmin()) return action !== 'cancel'; if (!this.isStaff()) return true; if (action === 'confirm') return this.#session.hasPermission('bookings.confirm') || this.canEdit(); if (action === 'attend') return this.#session.hasPermission('bookings.attend') || this.canEdit(); if (action === 'no-show') return this.#session.hasPermission('bookings.noShow') || this.canEdit(); return this.canEdit(); }
  showDetail(b: AdminBooking): void { this.selectedBooking.set(b); }
  statusLabel(status: string): string { return ({ Pending: 'Pendiente', pending: 'Pendiente', Confirmed: 'Confirmada', confirmed: 'Confirmada', Rejected: 'Rechazada', rejected: 'Rechazada', Cancelled: 'Cancelada', cancelled: 'Cancelada', Attended: 'Asistida', NoShow: 'No asistio', completed: 'Completada' } as Record<string, string>)[status] ?? status; }
  bookingTypeLabel(type: string): string { return ({ General: 'General', Ticket: 'Entrada', Table: 'Mesa', Box: 'Palco', Service: 'Servicio', SpecialService: 'Servicio especial' } as Record<string, string>)[type] ?? type; }
  actionLabel(action: string): string { return ({ confirm: 'Confirmar', reject: 'Rechazar', cancel: 'Cancelar', attend: 'Marcar asistencia', 'no-show': 'Marcar inasistencia' } as Record<string, string>)[action] ?? action; }
  private emptyBooking(): CreateBookingRequest { return { clientUserId: 0, conversationId: null, eventId: null, eventBookingOptionId: null, serviceId: null, promotionId: null, paymentIntentId: null, bookingType: 'General', bookingDate: '', peopleCount: 1, notes: '', totalAmount: null, currency: 'COP' }; }
  private emptyDirectReservation(): CreateDirectReservationRequest { return { reservableOptionId: 0, date: '', time: '', peopleCount: 1, notes: '' }; }
  private emptyOption(): CreateBookingOptionRequest { return { type:'General', name:'', capacity:1, availableQuantity:1, price:0, currency:'COP', startsAt:null, endsAt:null, isActive:true }; }
  private fail(message: string): void { this.error.set(message); this.#alerts.displayError(message); }
  private requestError(error: unknown): void { this.loading.set(false); this.#apiErrorHandler.fail(error); }
}
