import { Club } from "./club";
import { ClubUser } from "./club-user";

export interface Manage {
    id: number,
    clubId?: number,
    clubUserId: number,
    club?: Club,
    clubUser?: ClubUser
}