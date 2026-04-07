import { Client } from "./client"
import { Club } from "./club"
import { Payment } from "./payment"
import { Service } from "./service"

export interface Booking {
    id: number,
    creationDate?: string,
    bookingDate?: string,
    peopleNumber?: number,
    statusId: number,
    clientId: number,
    clubId: number,
    serviceId: number,
    client?: Client,
    club?: Club,
    payments?: Payment[],
    service?: Service
}