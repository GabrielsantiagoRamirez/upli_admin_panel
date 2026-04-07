import { Manage } from "./manage";

export interface ClubUser {
    id: number,
    creationDate?: string,
    name?: string,
    lastName?: string,
    email?: string,
    phone?: string,
    password?: string,
    rolId: number,
    statusId: number,
    manages?: Manage[]
}