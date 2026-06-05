export interface AdminLoginRequest {
  user: string;
  password: string;
}

export interface AdminSession {
  id?: number | string;
  userId?: number | string;
  name?: string;
  fullName?: string;
  email?: string;
  role?: string | number;
  roleId?: number;
  accountKind?: string;
  businessRoleId?: number;
  businessId?: number | string;
  clubId?: number | string;
  token?: string;
  authToken?: string;
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: string;
}
