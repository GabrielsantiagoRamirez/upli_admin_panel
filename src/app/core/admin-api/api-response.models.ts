export interface ApiResponse<T = unknown> {
  status?: boolean;
  success?: boolean;
  msg?: string;
  message?: string;
  errorCode?: string;
  field?: string;
  value?: T;
  data?: T;
}

export interface PagedResponse<T> {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  items: T[];
}

export interface ApiErrorResponse {
  status?: number;
  msg?: string;
  title?: string;
  detail?: string;
  type?: string;
  instance?: string;
  correlationId?: string;
  errorCode?: string;
  field?: string;
  message?: string;
  value?: unknown;
  errors?: Record<string, string[]>;
}

export function isApiFailure(response: Pick<ApiResponse, 'status' | 'success'> | null | undefined): boolean {
  return response?.status === false || response?.success === false;
}
