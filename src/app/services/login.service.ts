import { inject, Injectable } from '@angular/core';
import { environment } from '../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { Response } from '../interfaces/response';
import { Login } from '../interfaces/login';
import { catchError, throwError } from 'rxjs';
import { buildApiUrl } from '../core/admin-api/api-url.util';

@Injectable({
  providedIn: 'root',
})
export class LoginService {
  #apiUrl: string = `${environment.apiUrl}Login`;
  #http = inject(HttpClient);

  clientLogin(request: Login) {
    const modernRequest = { user: request.user, email: request.user, password: request.password };
    return this.#http.post<Response>(buildApiUrl('auth/user/login'), modernRequest).pipe(
      catchError((error) => {
        const status = Number(error?.status ?? 0);
        if (status !== 404 && status !== 405) return throwError(() => error);
        return this.#http.post<Response>(buildApiUrl('Login/ClientLogin'), request);
      })
    );
  }

  
  clubLogin(request: Login) {
    return this.#http.post<Response>(`${this.#apiUrl}/ClubLogin`, request);
  }
}
