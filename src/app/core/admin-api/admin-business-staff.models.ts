import { AdminUser } from './admin-users.models';

export interface BusinessStaff extends AdminUser {
  businessId?: number | string;
  businessName?: string;
  permissions?: string[];
  permissionsJson?: string | string[];
  isPrimaryOwner?: boolean;
}

export interface BusinessStaffPayload {
  fullName?: string;
  name?: string;
  lastName?: string;
  email: string;
  phone?: string;
  password?: string;
  businessId?: number | string;
  statusId?: number;
  rolId?: number;
  roleId?: number;
  businessStaffRole?: number;
  branchId?: number | string | null;
  permissions?: string[];
  permissionsJson?: string | string[];
  [key: string]: unknown;
}

export interface BusinessStaffPermissionsRequest {
  permissions: string[];
  permissionsJson?: string | string[];
}

export interface UpdateBusinessStaffStatusRequest {
  statusId: number;
}
