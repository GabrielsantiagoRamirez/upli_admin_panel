import { CinemaSeatStatus, CinemaSeatType, MovieShowtimeStatus, MovieStatus } from './admin-movie.models';
import { isMovieGuid, normalizeMovieGuid, validateMovieDto, validateSeats, validateShowtimeDto } from './movie-status.util';

describe('movie-status utilities', () => {
  const movieId = '9cc24360-e949-4f1a-82ea-ec45dc04eb28';
  const hallId = '32c80154-9d1a-49a3-a098-c1a94b989315';

  it('valida los límites de película', () => {
    expect(validateMovieDto({ title: '', minimumAge: 0, durationMinutes: 90, language: 'ES', status: MovieStatus.Draft })).toContain('título');
    expect(validateMovieDto({ title: 'Válida', minimumAge: 22, durationMinutes: 90, language: 'ES', status: MovieStatus.Draft })).toContain('edad');
  });

  it('rechaza layout sobre capacidad y duplicados case-insensitive', () => {
    const seat = { row: 'A', number: 1, type: CinemaSeatType.Standard, status: CinemaSeatStatus.Active };
    expect(validateSeats([seat, { ...seat, row: 'a' }], 2)).toContain('duplicado');
    expect(validateSeats([seat, { ...seat, number: 2 }], 1)).toContain('capacidad');
  });

  it('exige función futura, rango, moneda y precio', () => {
    const now = new Date('2030-01-01T00:00:00Z');
    const valid = {
      movieId, hallId, startsAt: '2030-01-02T00:00:00Z', endsAt: '2030-01-02T02:00:00Z',
      currency: 'COP', basePrice: 100, status: MovieShowtimeStatus.Scheduled,
    };
    expect(validateShowtimeDto(valid, now)).toBe('');
    expect(validateShowtimeDto({ ...valid, movieId: '123' }, now)).toContain('GUID');
    expect(validateShowtimeDto({ ...valid, currency: 'cop' }, now)).toContain('mayúsculas');
    expect(validateShowtimeDto({ ...valid, endsAt: valid.startsAt }, now)).toContain('posterior');
    expect(validateShowtimeDto({ ...valid, basePrice: 0 }, now)).toContain('mayor');
  });

  it('normaliza GUID válidos y rechaza Guid.Empty', () => {
    expect(isMovieGuid(movieId.toUpperCase())).toBeTrue();
    expect(normalizeMovieGuid(` ${movieId} `)).toBe(movieId);
    expect(isMovieGuid('00000000-0000-0000-0000-000000000000')).toBeFalse();
    expect(normalizeMovieGuid(42)).toBeNull();
  });
});
