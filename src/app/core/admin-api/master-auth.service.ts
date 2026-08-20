import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { finalize, Observable, of } from 'rxjs';
import { UserService } from '../../services/user.service';
import { buildApiUrl } from './api-url.util';

@Injectable({ providedIn: 'root' })
export class MasterAuthService {
  private readonly http = inject(HttpClient);
  private readonly users = inject(UserService);

  logout(): Observable<unknown> {
    const refreshToken = this.users.getCustomerRefreshToken();
    if (!refreshToken) {
      this.users.deleteCustomer();
      return of(null);
    }
    return this.http.post(buildApiUrl('auth/logout'), { refreshToken }).pipe(
      finalize(() => this.users.deleteCustomer())
    );
  }
}
