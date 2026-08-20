export interface LoginResponse {
    id?: number;
    userId?: number;
    name?: string;
    fullName?: string;
    authToken?: string;
    accessToken?: string;
    token?: string;
    refreshToken?: string;
    expiresIn?: Date | string;
    accessTokenExpiresAt?: string;
    refreshTokenExpiresAt?: string;
    role?: number;
    roleId?: number;
    roleName?: string;
    accountKind?: string;
    permissions?: string[];
    [key: string]: unknown;
}