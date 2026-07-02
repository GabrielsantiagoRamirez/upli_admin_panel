export interface AdminUser {
  id?: number | string;
  userId?: number | string;
  ciervoId?: string;
  ciervoCode?: string;
  fullName?: string;
  name?: string;
  lastName?: string;
  lastname?: string;
  email?: string;
  phone?: string;
  roleId?: number;
  role?: string;
  accountKind?: string;
  statusId?: number;
  status?: string;
  country?: string;
  state?: string;
  city?: string;
  businesses?: AdminUserBusiness[];
  [key: string]: unknown;
}

export interface AdminUserBusiness {
  id?: number | string;
  businessId?: number | string;
  name?: string;
  role?: string;
  isPrimaryOwner?: boolean;
  [key: string]: unknown;
}

export interface AdminUserPayload {
  fullName?: string;
  name?: string;
  lastName?: string;
  lastname?: string;
  email: string;
  phone?: string;
  identityDocument?: string;
  document?: string;
  password?: string;
  rolId?: number;
  roleId?: number;
  accountKind?: string;
  statusId?: number;
  country?: string;
  state?: string;
  city?: string;
  [key: string]: unknown;
}

export interface UpdateUserStatusRequest {
  statusId: number;
}
