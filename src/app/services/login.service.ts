import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { Response } from '../interfaces/response';
import { Login } from '../interfaces/login';
import { LoginResponse } from '../interfaces/login-response';

@Injectable({
  providedIn: 'root',
})
export class LoginService {
  #apiUrl: string = `${environment.apiUrl}Login`;
  #http = inject(HttpClient);

  clientLogin(request: Login) {
    return this.#http.post<Response>(`${this.#apiUrl}/ClientLogin`, request);
  }

  
  clubLogin(request: Login) {
    return this.#http.post<Response>(`${this.#apiUrl}/ClubLogin`, request);
  }
}
