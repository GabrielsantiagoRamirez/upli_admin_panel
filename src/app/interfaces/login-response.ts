export interface LoginResponse {
    id: number,
    name: string,
    authToken: string,
    expiresIn?: Date,
    role: number
}