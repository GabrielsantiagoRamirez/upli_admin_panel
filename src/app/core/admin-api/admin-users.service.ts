import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import {
  AdminUser,
  AdminUserPayload,
  UpdateUserStatusRequest,
} from './admin-users.models';

@Injectable({
  providedIn: 'root',
})
export class AdminUsersService {
  #http = inject(HttpClient);

  getUsers(filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<AdminUser[]>>(buildApiUrl('admin/users'), {
      params: this.toParams(filters),
    });
  }

  getUserById(id: number | string) {
    return this.#http.get<ApiResponse<AdminUser>>(buildApiUrl(`admin/users/${id}`));
  }

  getMe() {
    return this.#http.get<ApiResponse<AdminUser>>(buildApiUrl('admin/users/me'));
  }

  /** Perfil del usuario autenticado (owner/staff/admin/cliente). */
  getCurrentUserMe() {
    return this.#http.get<ApiResponse<AdminUser>>(buildApiUrl('users/me'));
  }

  searchUsers(filters: Record<string, string | number | undefined> = {}) {
    return this.#http.get<ApiResponse<AdminUser[]>>(buildApiUrl('admin/users/search'), {
      params: this.toParams(filters),
    });
  }

  createUser(payload: AdminUserPayload) {
    return this.#http.post<ApiResponse<AdminUser>>(buildApiUrl('admin/users'), payload);
  }

  updateUser(id: number | string, payload: AdminUserPayload) {
    return this.#http.put<ApiResponse<AdminUser>>(buildApiUrl(`admin/users/${id}`), payload);
  }

  updateStatus(id: number | string, payload: UpdateUserStatusRequest) {
    return this.#http.put<ApiResponse<AdminUser>>(
      buildApiUrl(`admin/users/${id}/status`),
      payload
    );
  }

  getUserBusinesses(id: number | string) {
    return this.#http.get<ApiResponse<unknown[]>>(
      buildApiUrl(`admin/users/${id}/businesses`)
    );
  }

  private toParams(filters: Record<string, string | number | undefined>): HttpParams {
    let params = new HttpParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        params = params.set(key, String(value));
      }
    });
    return params;
  }
}
