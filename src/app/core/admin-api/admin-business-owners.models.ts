import { AdminUser } from './admin-users.models';

export interface BusinessOwner extends AdminUser {
  businessId?: number | string;
  businessName?: string;
  canLogin?: boolean;
  isPrimaryOwner?: boolean;
}

export interface BusinessOwnerPayload {
  fullName?: string;
  name?: string;
  lastName?: string;
  email: string;
  phone?: string;
  identityDocument?: string;
  document?: string;
  password?: string;
  businessId?: number | string;
  statusId?: number;
  accountKind?: string;
  rolId?: number;
  roleId?: number;
  country?: string;
  state?: string;
  city?: string;
  [key: string]: unknown;
}

export interface BusinessOwnerAssignmentRequest {
  userId: number | string;
}

export interface UpdateBusinessOwnerStatusRequest {
  statusId: number;
}
