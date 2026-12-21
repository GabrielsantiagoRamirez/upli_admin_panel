import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ApiResponse, PagedResponse } from './api-response.models';
import { buildApiUrl } from './api-url.util';
import {
  CinemaAdminDto,
  CinemaHallAdminDto,
  CinemaSeatAdminDto,
  MovieAdminDto,
  MovieAdmissionConsumeResponse,
  MoviePageFilters,
  MovieShowtimeAdminDto,
  MovieShowtimeFilters,
  SaveCinemaDto,
  SaveCinemaHallDto,
  SaveCinemaSeatsDto,
  SaveMovieDto,
  SaveMovieShowtimeDto,
} from './admin-movie.models';

const ADMIN_BASE = 'v1/movie/admin';

@Injectable({ providedIn: 'root' })
export class AdminMovieService {
  #http = inject(HttpClient);

  getMovies(filters: MoviePageFilters = {}) {
    return this.#http.get<ApiResponse<PagedResponse<MovieAdminDto>>>(buildApiUrl(`${ADMIN_BASE}/movies`), {
      params: this.params(filters),
    });
  }

  createMovie(payload: SaveMovieDto) {
    return this.#http.post<ApiResponse<MovieAdminDto>>(buildApiUrl(`${ADMIN_BASE}/movies`), payload);
  }

  updateMovie(id: string, payload: SaveMovieDto) {
    return this.#http.put<ApiResponse<MovieAdminDto>>(buildApiUrl(`${ADMIN_BASE}/movies/${id}`), payload);
  }

  archiveMovie(id: string) {
    return this.#http.delete<ApiResponse<unknown>>(buildApiUrl(`${ADMIN_BASE}/movies/${id}`));
  }

  getCinemas(businessId: number) {
    return this.#http.get<ApiResponse<CinemaAdminDto[]>>(buildApiUrl(`${ADMIN_BASE}/cinemas`), {
      params: new HttpParams().set('businessId', businessId),
    });
  }

  createCinema(payload: SaveCinemaDto) {
    return this.#http.post<ApiResponse<CinemaAdminDto>>(buildApiUrl(`${ADMIN_BASE}/cinemas`), payload);
  }

  updateCinema(id: string, payload: SaveCinemaDto) {
    return this.#http.put<ApiResponse<CinemaAdminDto>>(buildApiUrl(`${ADMIN_BASE}/cinemas/${id}`), payload);
  }

  deactivateCinema(id: string) {
    return this.#http.delete<ApiResponse<unknown>>(buildApiUrl(`${ADMIN_BASE}/cinemas/${id}`));
  }

  getHalls(cinemaId: string) {
    return this.#http.get<ApiResponse<CinemaHallAdminDto[]>>(buildApiUrl(`${ADMIN_BASE}/cinemas/${cinemaId}/halls`));
  }

  createHall(cinemaId: string, payload: SaveCinemaHallDto) {
    return this.#http.post<ApiResponse<CinemaHallAdminDto>>(buildApiUrl(`${ADMIN_BASE}/cinemas/${cinemaId}/halls`), payload);
  }

  updateHall(id: string, payload: SaveCinemaHallDto) {
    return this.#http.put<ApiResponse<CinemaHallAdminDto>>(buildApiUrl(`${ADMIN_BASE}/halls/${id}`), payload);
  }

  deactivateHall(id: string) {
    return this.#http.delete<ApiResponse<unknown>>(buildApiUrl(`${ADMIN_BASE}/halls/${id}`));
  }

  getSeats(hallId: string) {
    return this.#http.get<ApiResponse<CinemaSeatAdminDto[]>>(buildApiUrl(`${ADMIN_BASE}/halls/${hallId}/seats`));
  }

  replaceSeats(hallId: string, payload: SaveCinemaSeatsDto) {
    return this.#http.put<ApiResponse<CinemaSeatAdminDto[]>>(buildApiUrl(`${ADMIN_BASE}/halls/${hallId}/seats`), payload);
  }

  getShowtimes(filters: MovieShowtimeFilters) {
    return this.#http.get<ApiResponse<PagedResponse<MovieShowtimeAdminDto>>>(buildApiUrl(`${ADMIN_BASE}/showtimes`), {
      params: this.params(filters),
    });
  }

  createShowtime(payload: SaveMovieShowtimeDto) {
    return this.#http.post<ApiResponse<MovieShowtimeAdminDto>>(buildApiUrl(`${ADMIN_BASE}/showtimes`), payload);
  }

  updateShowtime(id: string, payload: SaveMovieShowtimeDto) {
    return this.#http.put<ApiResponse<MovieShowtimeAdminDto>>(buildApiUrl(`${ADMIN_BASE}/showtimes/${id}`), payload);
  }

  cancelShowtime(id: string) {
    return this.#http.delete<ApiResponse<unknown>>(buildApiUrl(`${ADMIN_BASE}/showtimes/${id}`));
  }

  consumeAdmission(token: string) {
    return this.#http.post<ApiResponse<MovieAdmissionConsumeResponse>>(buildApiUrl('v1/movie/qr/consume'), { token });
  }

  private params(values: object): HttpParams {
    let params = new HttpParams();
    Object.entries(values).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim()) params = params.set(key, String(value));
    });
    return params;
  }
}
