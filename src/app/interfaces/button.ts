import { RolEnum } from "./rol-enum";

export interface Button {
    id: number,
    name: string,
    routerLink: string,
    icon: string,
    roles: RolEnum[]
}