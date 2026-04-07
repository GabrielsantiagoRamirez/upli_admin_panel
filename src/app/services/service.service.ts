import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { UserService } from './user.service';
import { Response } from '../interfaces/response';
import { Service } from '../interfaces/service';

@Injectable({
  providedIn: 'root'
})
export class ServiceService {

  #apiUrl: string = `${environment.apiUrl}Service/`;
  #http = inject(HttpClient);
  #userService = inject(UserService);

  add = (service: Service) => this.#http.post<Response>(`${this.#apiUrl}Add`, service, { headers: this.#userService.getHeadersClubUser() });

  get = (id: number) => this.#http.get<Response>(`${this.#apiUrl}Get?id=${id}`);

  getAllByClub = (clubId: number) => this.#http.get<Response>(`${this.#apiUrl}GetAllByClub?clubId=${clubId}`, { headers: this.#userService.getHeadersClubUser() });

  update = (service: Service) => this.#http.post<Response>(`${this.#apiUrl}Update`, service, { headers: this.#userService.getHeadersClubUser() });
}