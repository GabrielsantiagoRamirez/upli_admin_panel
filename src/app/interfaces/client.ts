import { Booking } from "./booking";
import { ClubComment } from "./club-comment";

export interface Client {
    id: number;
    creationDate?: string;
    name?: string;
    lastname?: string;
    identityDocument?: string;
    documentType?: string;
    email?: string;
    phone?: string;
    password?: string;
    rolId?: number;
    statusId?: number;
    code?: string;
    bookings?: Booking[],
    clubComments?: ClubComment[]
}