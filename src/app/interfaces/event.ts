import { Club } from "./club";

export interface Event {
  id: number;
  creationDate?: string;
  title?: string;
  description?: string;
  startDate?: string | null;
  endDate?: string | null;
  statusId: number;
  clubId: number;
  club?: Club;
  imageBase64?: string;
  image?: string;
  action?: string;
}
