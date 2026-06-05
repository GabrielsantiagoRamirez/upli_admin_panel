export interface AdminBusiness {
  id?: number | string;
  name?: string;
  status?: string;
  highlighted?: boolean;
  [key: string]: unknown;
}

export interface CreateBusinessRequest {
  [key: string]: unknown;
}

export interface UpdateBusinessRequest {
  [key: string]: unknown;
}

export interface UpdateBusinessStatusRequest {
  [key: string]: unknown;
}
