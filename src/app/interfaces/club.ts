import { Booking } from "./booking";
import { ClubComment } from "./club-comment";
import { Manage } from "./manage";
import { Service } from "./service";
import { Event } from "./event";

export interface Club {
    id: number,
    creationDate?: string,
    name?: string,
    description?: string,
    identityDocument?: string,
    phone?: string,
    whatsapp?: string,
    schedule?: string,
    address?: string,
    latitude?: number,
    longitude?: number,
    city?: string,
    state?: string,
    country?: string,
    score?: number,
    likes?: number,
    category?: number,
    open24Hours?: boolean,
    acceptsCiervoPayments?: boolean,
    hasDelivery?: boolean,
    requiresReservation?: boolean,
    isFamilyFriendly?: boolean,
    isPetFriendly?: boolean,
    isAccessible?: boolean,
    hasParking?: boolean,
    statusId?: number,
    approvalStatus?: number,
    approvalStatusName?: string,
    bookings?: Booking[],
    clubComments?: ClubComment[],
    manages?: Manage[],
    services?: Service[],
    events?: Event[],
    ImageBase64?: string;
    ImageUrl?: string;
    image?: string;
    clubUserId?: number;
    ciervoId?: string;
    qrCode?: string;
}

export type ClubCreateDTO = Omit<Club, 'id'>;
