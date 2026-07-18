export enum MovieStatus {
  Draft = 1,
  Published = 2,
  Archived = 3,
}

export enum CinemaStatus {
  Active = 1,
  Inactive = 2,
}

export enum CinemaHallStatus {
  Active = 1,
  Inactive = 2,
}

export enum CinemaSeatType {
  Standard = 1,
  Premium = 2,
  Accessible = 3,
  Companion = 4,
}

export enum CinemaSeatStatus {
  Active = 1,
  Inactive = 2,
}

export enum MovieShowtimeStatus {
  Scheduled = 1,
  OnSale = 2,
  SoldOut = 3,
  Cancelled = 4,
  Completed = 5,
}

export enum MovieAdmissionQrStatus {
  Active = 1,
  Consumed = 2,
  Expired = 3,
  Revoked = 4,
}

export interface SaveMovieDto {
  ownerBusinessId?: number | null;
  title: string;
  description?: string | null;
  minimumAge: number;
  durationMinutes: number;
  language: string;
  imageUrl?: string | null;
  status: MovieStatus;
}

export interface MovieAdminDto extends SaveMovieDto {
  id: string;
  createdAt: string;
  updatedAt?: string | null;
}

export interface SaveCinemaDto {
  businessId: number;
  publicName: string;
  status: CinemaStatus;
}

export interface CinemaAdminDto extends SaveCinemaDto {
  id: string;
  createdAt?: string;
  updatedAt?: string | null;
}

export interface SaveCinemaHallDto {
  name: string;
  capacity: number;
  layoutVersion: number;
  status: CinemaHallStatus;
}

export interface CinemaHallAdminDto extends SaveCinemaHallDto {
  id: string;
  cinemaId: string;
  createdAt?: string;
  updatedAt?: string | null;
}

export interface SaveCinemaSeatDto {
  row: string;
  number: number;
  type: CinemaSeatType;
  status: CinemaSeatStatus;
}

export interface SaveCinemaSeatsDto {
  seats: SaveCinemaSeatDto[];
}

export interface CinemaSeatAdminDto extends SaveCinemaSeatDto {
  id?: string;
  hallId?: string;
}

export interface SaveMovieShowtimeDto {
  movieId: string;
  hallId: string;
  startsAt: string;
  endsAt: string;
  currency: string;
  basePrice: number;
  status: MovieShowtimeStatus;
}

export interface MovieShowtimeAdminDto extends SaveMovieShowtimeDto {
  id: string;
  cinemaId?: string;
  movieTitle?: string;
  hallName?: string;
  createdAt?: string;
  updatedAt?: string | null;
}

export interface MovieAdmissionConsumeResponse {
  qrId: number | string;
  reservationId: number | string;
  consumedAt: string;
}

export interface MoviePageFilters {
  page?: number;
  pageSize?: number;
  businessId?: number;
}

export interface MovieShowtimeFilters {
  cinemaId: string;
  page?: number;
  pageSize?: number;
}
