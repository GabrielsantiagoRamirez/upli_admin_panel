import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { UserService } from './user.service';
import { Response } from '../interfaces/response';
import { Client } from '../interfaces/client'; 

interface ConfirmRegisterPayload {
  code: string;
  userClient: Client; 
}

@Injectable({
  providedIn: 'root',
})
export class ClientService {
  #apiUrl: string = `${environment.apiUrl}Client/`; 
  #http = inject(HttpClient);
  #userService = inject(UserService);
  headers = new HttpHeaders({
    'Content-Type': 'application/json',
  });

  get = (clientId: number) =>
    this.#http.get<Response>(`${this.#apiUrl}Get?id=${clientId}`, {
      headers: this.headers,
    });

  sendVerificationCode(data: Client) {
    return this.#http.post<Response>(
      `${this.#apiUrl}send-verification-code`,
      data
    );
  }

  confirmAndRegister(payload: ConfirmRegisterPayload) {
    return this.#http.post<Response>(
      `${this.#apiUrl}confirm-registration`,
      payload
    );
  }

  saveLocation(payload: {
    ClientId: number;
    latitude: number;
    longitude: number;
  }) {
    return this.#http.post(`${this.#apiUrl}location`, payload);
  }
}
