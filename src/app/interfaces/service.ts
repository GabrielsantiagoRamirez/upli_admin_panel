import { Booking } from "./booking";
import { Club } from "./club";

export interface Service {
    id: number,
    creationDate?: string,
    code?: string,
    title?: string,
    description?: string,
    capacity: number,
    duration: number,
    price?: number,
    statusId?: number,
    category?: number,
    subCategory?: number,
    clubId?: number,
    club?: Club,
    bookings?: Booking[]
}