import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { UserService } from './user.service';
import { Response } from '../interfaces/response';
import { Event } from '../interfaces/event';

@Injectable({
  providedIn: 'root'
})
export class EventService {

  #apiUrl: string = `${environment.apiUrl}Event/`;
  #http = inject(HttpClient);
  #userService = inject(UserService);

  add = (event: Event) => this.#http.post<Response>(`${this.#apiUrl}Add`, event, { headers: this.#userService.getHeadersClubUser() });

  get = (eventId: number) => this.#http.get<Response>(`${this.#apiUrl}Get?id=${eventId}`);

  getAllByClubId = (clubId: number) => this.#http.get<Response>(`${this.#apiUrl}GetAllByClubId?clubId=${clubId}`);

  getAllByClubIdUpcoming = (clubId: number) => this.#http.get<Response>(`${this.#apiUrl}GetAllByClubIdUpcoming?clubId=${clubId}`);

  update = (event: Event) => this.#http.post<Response>(`${this.#apiUrl}Update`, event, { headers: this.#userService.getHeadersClubUser() });

}