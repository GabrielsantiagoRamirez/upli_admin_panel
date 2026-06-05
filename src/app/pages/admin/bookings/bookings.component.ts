import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminBookingsService } from '../../../core/admin-api/admin-bookings.service';
import { ApiErrorService } from '../../../core/admin-api/api-error.service';
import { AlertService } from '../../../services/alert.service';
import { ApiResponse } from '../../../core/admin-api/api-response.models';
import { AdminBooking } from '../../../core/admin-api/admin-bookings.models';
import { BusinessContextService } from '../../../core/admin-api/business-context.service';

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

  selectedBusinessId = '';
  loading = signal(false);
  error = signal('');
  bookings = signal<AdminBooking[]>([]);
  canSelectBusiness = () => this.#businessContext.canSelectBusiness();

  ngOnInit(): void {
    this.selectedBusinessId = this.#businessContext.activeBusinessId();
    if (this.selectedBusinessId) this.loadBookings();
  }

  loadBookings() {
    this.syncSelectedBusiness();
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
    this.loading.set(true);
    this.#bookingsService
      .updateBookingStatus(booking.id!, { status })
      .subscribe({
        next: () => {
          this.loading.set(false);
          this.bookings.update((list) =>
            list.map((item) =>
              item.id === booking.id ? { ...item, status } : item
            )
          );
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
}
