import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { UserService } from './user.service';
import { Booking } from '../interfaces/booking';
import { Response } from '../interfaces/response';

@Injectable({
  providedIn: 'root'
})
export class BookingService {

  #apiUrl: string = `${environment.apiUrl}Booking/`;
  #http = inject(HttpClient);
  #userService = inject(UserService);

  get = (bookingId: number) => this.#http.get<Response>(`${this.#apiUrl}Get?id=${bookingId}`,  { headers: this.#userService.getHeadersCustomer() });

  add = (booking: Booking) => this.#http.post<Response>(`${this.#apiUrl}Add`, booking, { headers: this.#userService.getHeadersCustomer() });

  getAllByClient = (clientId: number) => this.#http.get<Response>(`${this.#apiUrl}GetByClient?clientId=${clientId}`, { headers: this.#userService.getHeadersCustomer() });

  getAllByClub = (clubId: number) => this.#http.get<Response>(`${this.#apiUrl}GetByClub?clubId=${clubId}`, { headers: this.#userService.getHeadersClubUser() });

  update = (booking: Booking) => this.#http.post<Response>(`${this.#apiUrl}Update`, booking);
  
}