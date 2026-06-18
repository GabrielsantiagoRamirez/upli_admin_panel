import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AdminBookingsService } from '../../../core/admin-api/admin-bookings.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { AdminBooking } from '../../../core/admin-api/admin-bookings.models';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';
import { AdminSessionService } from '../../../core/admin-api/admin-session.service';

@Component({
  selector: 'app-admin-bookings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './bookings.component.html',
  styleUrl: './bookings.component.scss',
})
export class AdminBookingsComponent implements OnInit {
  #bookingsService = inject(AdminBookingsService);
  #apiErrorService = inject(ApiErrorService);
  #alertService = inject(AlertService);
  #businessContext = inject(BusinessContextService);
  #sessionService = inject(AdminSessionService);
  #route = inject(ActivatedRoute);

  selectedBusinessId = '';
  loading = signal(false);
  error = signal('');
  bookings = signal<AdminBooking[]>([]);
  canSelectBusiness = () => this.#businessContext.canSelectBusiness();
  isSuperAdmin = () => this.#sessionService.isSuperAdmin();
  isStaff = () => this.#sessionService.isBusinessStaff();
  canView = () => !this.isStaff() || this.#sessionService.hasPermission('bookings.view');
  canEdit = () => !this.isStaff() || this.#sessionService.hasPermission('bookings.edit');
  selectedBooking = signal<AdminBooking | null>(null);

  ngOnInit(): void {
    this.selectedBusinessId = this.#route.snapshot.paramMap.get('businessId') ?? this.#businessContext.activeBusinessId();
    if (!this.isSuperAdmin() && this.selectedBusinessId) {
      this.#businessContext.setSelectedBusinessId(this.selectedBusinessId);
    }
    if (this.selectedBusinessId) this.loadBookings();
  }

  loadBookings() {
    this.syncSelectedBusiness();
    if (!this.canView()) {
      this.bookings.set([]);
      this.error.set('No tienes permiso para ver este modulo.');
      return;
    }
    if (this.isSuperAdmin()) {
      this.loading.set(true);
      this.error.set('');
      this.#bookingsService.getGlobalBookings().subscribe({
        next: (response) => {
          this.loading.set(false);
          this.bookings.set((this.extractData(response) as AdminBooking[]) ?? []);
        },
        error: (err) => {
          this.loading.set(false);
          this.error.set(this.#apiErrorService.getErrorMessage(err));
        },
      });
      return;
    }

    const businessId = this.#businessContext.activeBusinessId();
    if (!businessId) {
      this.error.set('Selecciona un negocio para consultar reservas.');
      return;
    }

    this.loading.set(true);
    this.error.set('');
    this.#bookingsService.getBookingsByBusiness(businessId).subscribe({
      next: (response) => {
        this.loading.set(false);
        this.bookings.set((this.extractData(response) as AdminBooking[]) ?? []);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(this.#apiErrorService.getErrorMessage(err));
      },
    });
  }

  private syncSelectedBusiness(): void {
    if (this.canSelectBusiness()) {
      this.#businessContext.setSelectedBusinessId(this.selectedBusinessId);
    }
  }

  updateStatus(booking: AdminBooking, status: string) {
    if (!this.canEdit()) {
      this.#alertService.displayError('No tienes permiso para realizar esta accion.');
      return;
    }
    if (!confirm('Confirmar cambio de estado de la reserva.')) return;
    this.loading.set(true);
    this.#bookingsService
      .updateBookingStatus(booking.id!, { status })
      .subscribe({
        next: (response) => {
          this.loading.set(false);
          if (response.status === false || response.success === false) {
            this.#alertService.displayError(response.message ?? response.msg ?? 'No se pudo actualizar la reserva.');
            return;
          }
          this.bookings.update((list) =>
            list.map((item) =>
              item.id === booking.id ? { ...item, status } : item
            )
          );
          if (this.selectedBooking()?.id === booking.id) {
            this.selectedBooking.set({ ...booking, status });
          }
          this.#alertService.displaySuccess('Estado de reserva actualizado.');
        },
        error: (err) => {
          this.loading.set(false);
          this.#alertService.displayError(this.#apiErrorService.getErrorMessage(err));
        },
      });
  }

  private extractData(response: ApiResponse<unknown> | null): unknown {
    if (!response) return null;
    return response.value ?? response.data ?? null;
  }

  showDetail(booking: AdminBooking): void {
    this.selectedBooking.set(booking);
  }

  value(booking: AdminBooking | null, ...keys: string[]): unknown {
    if (!booking) return '-';
    return keys.map(key => booking[key]).find(value => value !== undefined && value !== null && value !== '') ?? '-';
  }
}
