import {
  CinemaHallStatus,
  CinemaSeatStatus,
  CinemaSeatType,
  CinemaStatus,
  MovieShowtimeStatus,
  MovieStatus,
  SaveCinemaHallDto,
  SaveCinemaSeatDto,
  SaveMovieDto,
  SaveMovieShowtimeDto,
} from './admin-movie.models';

export const MOVIE_STATUS_OPTIONS = enumOptions(MovieStatus, {
  [MovieStatus.Draft]: 'Borrador',
  [MovieStatus.Published]: 'Publicada',
  [MovieStatus.Archived]: 'Archivada',
});
export const CINEMA_STATUS_OPTIONS = enumOptions(CinemaStatus, { 1: 'Activo', 2: 'Inactivo' });
export const HALL_STATUS_OPTIONS = enumOptions(CinemaHallStatus, { 1: 'Activa', 2: 'Inactiva' });
export const SEAT_STATUS_OPTIONS = enumOptions(CinemaSeatStatus, { 1: 'Activo', 2: 'Inactivo' });
export const SEAT_TYPE_OPTIONS = enumOptions(CinemaSeatType, {
  1: 'Estándar', 2: 'Premium', 3: 'Accesible', 4: 'Acompañante',
});
export const SHOWTIME_STATUS_OPTIONS = enumOptions(MovieShowtimeStatus, {
  1: 'Programada', 2: 'En venta', 3: 'Agotada', 4: 'Cancelada', 5: 'Finalizada',
});

export function movieStatusLabel(status: MovieStatus): string {
  return MOVIE_STATUS_OPTIONS.find(option => option.value === status)?.label ?? `Estado ${status}`;
}

export function showtimeStatusLabel(status: MovieShowtimeStatus): string {
  return SHOWTIME_STATUS_OPTIONS.find(option => option.value === status)?.label ?? `Estado ${status}`;
}

export function validateMovieDto(dto: SaveMovieDto): string {
  const title = dto.title.trim();
  if (title.length < 1 || title.length > 180) return 'El título debe tener entre 1 y 180 caracteres.';
  if ((dto.description?.trim().length ?? 0) > 2000) return 'La descripción admite máximo 2000 caracteres.';
  if (!Number.isInteger(+dto.minimumAge) || +dto.minimumAge < 0 || +dto.minimumAge > 21) return 'La edad mínima debe ser un entero entre 0 y 21.';
  if (!Number.isInteger(+dto.durationMinutes) || +dto.durationMinutes < 1 || +dto.durationMinutes > 600) return 'La duración debe estar entre 1 y 600 minutos.';
  if (!dto.language.trim() || dto.language.trim().length > 40) return 'El idioma es obligatorio y admite máximo 40 caracteres.';
  if (dto.ownerBusinessId != null && (!Number.isInteger(+dto.ownerBusinessId) || +dto.ownerBusinessId <= 0)) return 'El comercio debe ser un ID positivo.';
  if (dto.imageUrl?.trim()) {
    if (dto.imageUrl.trim().length > 500) return 'La URL de imagen admite máximo 500 caracteres.';
    try { new URL(dto.imageUrl.trim()); } catch { return 'La imagen debe ser una URL válida.'; }
  }
  return '';
}

export function validateHallDto(dto: SaveCinemaHallDto): string {
  if (!dto.name.trim() || dto.name.trim().length > 80) return 'El nombre de sala es obligatorio y admite máximo 80 caracteres.';
  if (!Number.isInteger(+dto.capacity) || +dto.capacity < 1 || +dto.capacity > 1000) return 'La capacidad debe ser un entero entre 1 y 1000.';
  if (!Number.isInteger(+dto.layoutVersion) || +dto.layoutVersion < 1) return 'La versión de layout debe ser al menos 1.';
  return '';
}

export function validateSeats(seats: SaveCinemaSeatDto[], capacity: number): string {
  if (seats.length < 1 || seats.length > 1000) return 'El layout debe contener entre 1 y 1000 asientos.';
  if (!Number.isInteger(+capacity) || capacity < 1 || seats.length > capacity) return 'El layout no puede superar la capacidad de la sala.';
  const seen = new Set<string>();
  for (let index = 0; index < seats.length; index++) {
    const seat = seats[index];
    const row = seat.row.trim();
    if (!row || row.length > 12) return `Asiento ${index + 1}: la fila es obligatoria y admite máximo 12 caracteres.`;
    if (!Number.isInteger(+seat.number) || +seat.number < 1 || +seat.number > 1000) return `Asiento ${index + 1}: el número debe estar entre 1 y 1000.`;
    const key = `${row.toLocaleLowerCase()}|${seat.number}`;
    if (seen.has(key)) return `El asiento ${row}-${seat.number} está duplicado (sin distinguir mayúsculas).`;
    seen.add(key);
  }
  return '';
}

const GUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMPTY_GUID = '00000000-0000-0000-0000-000000000000';

export function isMovieGuid(value: unknown): value is string {
  const normalized = typeof value === 'string' ? value.trim() : '';
  return GUID_PATTERN.test(normalized) && normalized.toLowerCase() !== EMPTY_GUID;
}

export function normalizeMovieGuid(value: unknown): string | null {
  const normalized = typeof value === 'string' ? value.trim() : '';
  return isMovieGuid(normalized) ? normalized : null;
}

export function validateShowtimeDto(dto: SaveMovieShowtimeDto, now = new Date()): string {
  if (!isMovieGuid(dto.movieId)) return 'Selecciona una película con GUID válido.';
  if (!isMovieGuid(dto.hallId)) return 'Selecciona una sala con GUID válido.';
  const starts = new Date(dto.startsAt);
  const ends = new Date(dto.endsAt);
  if (Number.isNaN(starts.getTime()) || starts.getTime() <= now.getTime()) return 'La función debe comenzar en el futuro.';
  if (Number.isNaN(ends.getTime()) || ends.getTime() <= starts.getTime()) return 'El fin debe ser posterior al inicio.';
  if (!/^[A-Z]{3}$/.test(dto.currency)) return 'La moneda debe tener exactamente tres letras mayúsculas.';
  if (!Number.isFinite(+dto.basePrice) || +dto.basePrice <= 0) return 'El precio base debe ser mayor que cero.';
  return '';
}

export function toIsoDate(localDate: string): string {
  const parsed = new Date(localDate);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toISOString();
}

function enumOptions<T extends number>(_: object, labels: Record<number, string>): Array<{ value: T; label: string }> {
  return Object.entries(labels).map(([value, label]) => ({ value: Number(value) as T, label }));
}
