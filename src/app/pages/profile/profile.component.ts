import { Component, computed, inject, linkedSignal, OnInit, signal } from '@angular/core';
import { UserService } from '../../services/user.service';
import { SignUpComponent } from './sign-up/sign-up.component';
import { LoginComponent } from './login/login.component';
import { AlertService } from '../../services/alert.service';
import { BookingService } from '../../services/booking.service';
import { Booking } from '../../interfaces/booking';
import { DatePipe } from '@angular/common';
import { StatusPipe } from '../../common/status.pipe';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [SignUpComponent, LoginComponent, DatePipe, StatusPipe],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.scss'
})
export default class ProfileComponent implements OnInit {

  #userService = inject(UserService);
  #alertService = inject(AlertService);
  #bookingService = inject(BookingService);

  isUserLogged = computed(() => this.#userService.isCustomerLogged());
  user = computed(() => this.#userService.customer());
  bookingList = signal<Booking[]>([]);
  _ = linkedSignal({ source: this.isUserLogged, computation: this.getBookingList });

  logout = () => this.#userService.deleteCustomer();

  ngOnInit(): void {
    if (this.isUserLogged()) {
      this.getBookingList();
    }
  }

  getBookingList() {
    this.#alertService.loadingStatus(true);
    this.#bookingService.getAllByClient(this.user().id).subscribe({
      next: (response) => {
        let result = this.#alertService.finishRequest(response);
        if (result) {
          this.bookingList.set(result);
        }
      },
      error: (error) => this.#alertService.displayError(error)
    });
  }

  updateBookingStatus(booking: Booking, statusId: number) {
    this.#alertService.loadingStatus(true);
    booking.statusId = statusId;
    let copy = { ...booking };
    copy.client = undefined;
    copy.club = undefined;
    copy.service = undefined;
    this.#bookingService.update(copy).subscribe({
      next: (response) => {
        let result = this.#alertService.finishRequest(response);
        if (result) {
          this.#alertService.displaySuccess('Reserva cancelada correctamente');
        }
      },
      error: (error) => this.#alertService.displayError(error)
    });
  }

}