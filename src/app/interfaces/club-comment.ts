import { Client } from "./client";
import { Club } from "./club";

export interface ClubComment {
    id: number,
    creationDate: string,
    score?: number,
    comment?: string,
    clubId: number,
    clientId: number,
    client?: Client,
    club?: Club
}