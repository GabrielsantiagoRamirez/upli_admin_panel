import { Component, computed, inject, model, OnInit, signal } from '@angular/core';
import { UserService } from '../../services/user.service';
import { LoginComponent } from "../profile/login/login.component";
import { SignUpComponent } from "../profile/sign-up/sign-up.component";
import { ActivatedRoute, Router } from '@angular/router';
import { ServiceService } from '../../services/service.service';
import { AlertService } from '../../services/alert.service';
import { Service } from '../../interfaces/service';
import { FormsModule } from '@angular/forms';
import { Booking } from '../../interfaces/booking';
import { BookingService } from '../../services/booking.service';

@Component({
  selector: 'app-booking',
  imports: [LoginComponent, SignUpComponent, FormsModule],
  templateUrl: './booking.component.html',
  styleUrl: './booking.component.scss'
})
export default class BookingComponent implements OnInit {

  #userService = inject(UserService);
  #activateRoute = inject(ActivatedRoute);
  #servicesService = inject(ServiceService);
  #alertService = inject(AlertService);
  #bookingService = inject(BookingService);
  #router = inject(Router);

  isUserLogged = computed(() => this.#userService.isCustomerLogged());
  user = computed(() => this.#userService.customer());
  service = signal<Service | undefined>(undefined);

  ngOnInit(): void {
    this.getService(Number(this.#activateRoute.snapshot.params['id']));
  }

  getService(id: number) {
    this.#alertService.loadingStatus(true);
    this.#servicesService.get(id).subscribe({
      next: (data) => {
        let service = this.#alertService.finishRequest(data);
        if (service)
          this.service.set(service);
      },
      error: (ex) => this.#alertService.displayError(ex.message)
    });
  }

  bookingDate = model<string>('');
  bookingTime = model<string>('');
  peopleNumber = model<number>(0);

  submitBooking() {
    if (!this.validateBooking()) return;
    this.#alertService.loadingStatus(true);
    let newBooking: Booking = {
      id: 0,
      clientId: this.user().id!,
      serviceId: this.service()?.id!,
      bookingDate: `${this.bookingDate()}T${this.bookingTime()}:00`,
      statusId: 0,
      clubId: this.service()?.clubId!,
      peopleNumber: this.peopleNumber(),
    }
    this.#bookingService.add(newBooking).subscribe({
      next: (data) => {
        let booking = this.#alertService.finishRequest(data);
        if (booking) {
          this.#alertService.displaySuccess("Booking created successfully!");
          this.bookingDate.set('');
          this.bookingTime.set('');
          this.peopleNumber.set(0);
          this.#alertService.displaySuccess("¡Reserva creada satisfactoriamente!");
          this.#router.navigate(['/', 'profile']);
        }
      },
      error: (ex) => this.#alertService.displayError(ex.message)
    });
  }

  validateBooking() {
    if (this.bookingDate() === '' || this.bookingTime() === '' || this.peopleNumber() <= 0) {
      this.#alertService.displayError("Por favor agrega toda la información.");
      return false;
    }
    return true;
  }

}