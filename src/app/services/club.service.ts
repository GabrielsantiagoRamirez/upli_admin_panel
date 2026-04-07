import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { Response } from '../interfaces/response';
import { UserService } from './user.service';
import { Club } from '../interfaces/club';
import { Manage } from '../interfaces/manage';
import { ClubCreateDTO } from '../interfaces/club';

@Injectable({
  providedIn: 'root',
})
export class ClubService {
  #apiUrl: string = `${environment.apiUrl}Club/`;
  #http = inject(HttpClient);
  #userService = inject(UserService);

  getClubScore = (score: number) => {
    let stars = [];
    if (score > 1) {
      let count = Math.round(score);

      for (let i = 0; i < count; i++) stars.push('ok');
    }
    return stars.toString().replaceAll(',', '');
  };

  add = (club: ClubCreateDTO) =>
    this.#http.post<Response>(`${this.#apiUrl}Add`, club, {
      headers: this.#userService.getHeadersClubUser(),
    });

  getById = (clubId: number) =>
    this.#http.get<Response>(`${this.#apiUrl}GetById?id=${clubId}`);

  getByIdForClient = (clubId: number) =>
    this.#http.get<Response>(`${this.#apiUrl}GetByIdForClient?id=${clubId}`);

  addManage = (manage: Manage) =>
    this.#http.post<Response>(`${this.#apiUrl}AddManage`, manage, {
      headers: this.#userService.getHeadersClubUser(),
    });

  getAllByUser = (clubUserId: number) =>
    this.#http.get<Response>(
      `${this.#apiUrl}GetAllByUser?clubUserId=${clubUserId}`,
      { headers: this.#userService.getHeadersClubUser() }
    );

  getAllByGeoLocation = (latitude: number, longitude: number) =>
    this.#http.get<Response>(
      `${
        this.#apiUrl
      }GetAllByGeoLocation?latitude=${latitude}&longitude=${longitude}`
    );

  update = (club: Club) =>
    this.#http.post<Response>(`${this.#apiUrl}Update`, club, {
      headers: this.#userService.getHeadersClubUser(),
    });

  updateAdmin = (club: Club) =>
    this.#http.post<Response>(`${this.#apiUrl}Update`, club, {
      headers: this.#userService.getHeaders(),
    });

  getAll = () => this.#http.get<Response>(`${this.#apiUrl}GetAll`);

  
}
