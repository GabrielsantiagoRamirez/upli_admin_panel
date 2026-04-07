import { Booking } from "./booking"

export interface Payment {
    id: number,
    creationDate?: string,
    amount?: number,
    paymentMode: number,
    statusId: number
    transactionId?: string,
    bookingId?: number,
    booking?: Booking
}