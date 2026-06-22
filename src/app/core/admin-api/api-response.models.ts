export interface ApiResponse<T = unknown> {
  status?: boolean;
  success?: boolean;
  msg?: string;
  message?: string;
  value?: T;
  data?: T;
}

export interface ApiErrorResponse {
  status?: number;
  msg?: string;
  title?: string;
  message?: string;
  errors?: Record<string, string[]>;
}
