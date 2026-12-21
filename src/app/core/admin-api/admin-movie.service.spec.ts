import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MovieStatus } from './admin-movie.models';
import { AdminMovieService } from './admin-movie.service';

describe('AdminMovieService', () => {
  const movieId = '9cc24360-e949-4f1a-82ea-ec45dc04eb28';
  const cinemaId = '96c7e2e8-7a09-4072-9289-94ff862d96c3';
  let service: AdminMovieService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(AdminMovieService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('usa el endpoint administrativo exacto para películas', () => {
    service.getMovies({ page: 2, pageSize: 25, businessId: 7 }).subscribe();
    const request = http.expectOne(req => req.url.endsWith('/api/v1/movie/admin/movies'));
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('businessId')).toBe('7');
    request.flush({ status: true, value: { page: 2, pageSize: 25, total: 0, totalPages: 0, items: [] } });
  });

  it('envía el DTO sin alterar al crear película', () => {
    const dto = { ownerBusinessId: 7, title: 'Movie', minimumAge: 7, durationMinutes: 90, language: 'ES', status: MovieStatus.Published };
    service.createMovie(dto).subscribe();
    const request = http.expectOne(req => req.url.endsWith('/api/v1/movie/admin/movies'));
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(dto);
    request.flush({ status: true, value: { ...dto, id: movieId, createdAt: new Date().toISOString() } });
  });

  it('conserva el GUID del cine en rutas jerárquicas', () => {
    service.getHalls(cinemaId).subscribe();
    const request = http.expectOne(req => req.url.endsWith(`/api/v1/movie/admin/cinemas/${cinemaId}/halls`));
    expect(request.request.method).toBe('GET');
    request.flush({ status: true, value: [] });
  });

  it('consume únicamente por /api/v1/movie/qr/consume', () => {
    service.consumeAdmission('12345678901234567890').subscribe();
    const request = http.expectOne(req => req.url.endsWith('/api/v1/movie/qr/consume'));
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ token: '12345678901234567890' });
    request.flush({ status: true, value: { qrId: 1, reservationId: 2, consumedAt: new Date().toISOString() } });
  });
});
