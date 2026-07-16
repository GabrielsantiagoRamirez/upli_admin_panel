export interface BusinessDiscoveryAmenities {
  open24Hours?: boolean;
  acceptsCiervoPayments?: boolean;
  hasDelivery?: boolean;
  requiresReservation?: boolean;
  isFamilyFriendly?: boolean;
  isPetFriendly?: boolean;
  isAccessible?: boolean;
  hasParking?: boolean;
}

export interface AdminBusiness extends BusinessDiscoveryAmenities {
  id?: number | string;
  creationDate?: string;
  name?: string;
  description?: string;
  phone?: string;
  whatsapp?: string;
  schedule?: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  city?: string;
  state?: string;
  country?: string;
  score?: number;
  likes?: number;
  category?: number;
  identityDocument?: string;
  statusId?: number;
  status?: string;
  approvalStatus?: number;
  approvalStatusName?: string;
  highlighted?: boolean;
  [key: string]: unknown;
}

export interface BusinessPayload extends BusinessDiscoveryAmenities {
  name: string;
  description?: string;
  phone?: string;
  whatsapp?: string;
  schedule?: string;
  address: string;
  latitude?: number | null;
  longitude?: number | null;
  city: string;
  state: string;
  country: string;
  category?: number;
  identityDocument?: string;
  statusId: number;
}

export type CreateBusinessRequest = BusinessPayload;
export type UpdateBusinessRequest = BusinessPayload;

export interface UpdateBusinessStatusRequest {
  statusId: number;
}
