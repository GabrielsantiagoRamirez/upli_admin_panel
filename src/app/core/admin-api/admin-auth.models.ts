export interface AdminLoginRequest {
  email: string;
  password: string;
}

export interface AdminSession {
  id?: number | string;
  userId?: number | string;
  name?: string;
  fullName?: string;
  email?: string;
  username?: string;
  userName?: string;
  ciervoId?: string;
  ciervoCode?: string;
  ciervoUserCode?: string;
  role?: string | number;
  roleId?: number;
  roleName?: string;
  accountKind?: string;
  businessRoleId?: number;
  businessId?: number | string;
  clubId?: number | string;
  permissions?: string[];
  permissionsJson?: string | string[];
  token?: string;
  authToken?: string;
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: string;
}

export interface AdminRefreshTokenRequest {
  refreshToken: string;
}
