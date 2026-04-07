import { Component, inject, OnInit, signal } from '@angular/core';
import { ClubService } from '../../services/club.service';
import { Club } from '../../interfaces/club';
import { AlertService } from '../../services/alert.service';
import { ActivatedRoute } from '@angular/router';
import { Booking } from '../../interfaces/booking';
import { BookingService } from '../../services/booking.service';
import { DatePipe } from '@angular/common';
import { StatusPipe } from '../../common/status.pipe';

@Component({
  selector: 'app-club-bookings',
  imports: [DatePipe, StatusPipe],
  templateUrl: './club-bookings.component.html',
  styleUrl: './club-bookings.component.scss'
})
export default class ClubBookingsComponent implements OnInit {

  #clubService = inject(ClubService);
  #alertService = inject(AlertService);
  #route = inject(ActivatedRoute);
  #bookingService = inject(BookingService);

  protected club = signal<Club | null>(null);
  bookingList = signal<Booking[]>([]);

  ngOnInit(): void {
    this.getClub(Number(this.#route.snapshot.paramMap.get('clubId')));
  }

  getClub(clubId: number) {
    this.#alertService.loadingStatus(true);
    this.#clubService.getById(clubId).subscribe({
      next: (response) => {
        let result = this.#alertService.finishRequest(response);
        if (result) {
          this.club.set(result);
          this.getBookingList();
        }
      },
      error: (error) => this.#alertService.displayError(error)
    });
  }

  getBookingList() {
    this.#alertService.loadingStatus(true);
    this.#bookingService.getAllByClub(this.club()?.id!).subscribe({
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
          this.#alertService.displaySuccess('Estado actualizado correctamente');
        }
      },
      error: (error) => this.#alertService.displayError(error)
    });
  }

  isBookingExpired(bookingDate: string | Date | undefined): boolean {
    if (!bookingDate) return false;
    const today = new Date();
    const booking = new Date(bookingDate);
    return booking < today;
  }

}