import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { UserService } from './user.service';
import { Response } from '../interfaces/response';
import { Club } from '../interfaces/club';
import { ClubUser } from '../interfaces/club-user';
import { HttpHeaders } from '@angular/common/http';

interface ConfirmRegisterPayload {
  code: string;
  user: ClubUser;
}

@Injectable({
  providedIn: 'root',
})
export class ClubUserService {
  #apiUrl: string = `${environment.apiUrl}ClubUser/`;
  #http = inject(HttpClient);
  #userService = inject(UserService);
  headers = new HttpHeaders({
    'Content-Type': 'application/json',
  });

  // add = (clubUser: Club) =>
  //   this.#http.post<Response>(`${this.#apiUrl}Add`, clubUser, {
  //     withCredentials: true,
  //   });

  get = (clubUserId: number) =>
    this.#http.get<Response>(`${this.#apiUrl}Get?id=${clubUserId}`, {
      headers: this.#userService.getHeadersClubUser(),
    });

    sendVerificationCode(data: ClubUser) {
      return this.#http.post<Response>(
        `${this.#apiUrl}send-verification-code`,
        data
      );
    }
    

  confirmAndRegister(payload: ConfirmRegisterPayload) {
    return this.#http.post<Response>(
      `${this.#apiUrl}/api/ClubUser/confirm-registration`,	
      payload
    );
  }

  saveLocation(payload: {
    clubUserId: number;
    latitude: number;
    longitude: number;
  }) {
    return this.#http.post(`${this.#apiUrl}/api/ClubUser/locationClubUser`, payload);
  }
}
