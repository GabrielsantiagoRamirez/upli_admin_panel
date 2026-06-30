import { ApiResponse } from './api-response.models';
import { PagedResult } from './admin-paid-content.models';

export function extractApiItems<T>(response: ApiResponse<unknown> | null | undefined): T[] {
  const data = response?.value ?? response?.data;
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object' && Array.isArray((data as PagedResult<T>).items)) {
    return (data as PagedResult<T>).items ?? [];
  }
  return [];
}

export function extractApiPaged<T>(response: ApiResponse<unknown> | null | undefined): {
  items: T[];
  page: number;
  totalPages: number;
  total: number;
} {
  const data = response?.value ?? response?.data;
  if (Array.isArray(data)) {
    return { items: data as T[], page: 1, totalPages: 1, total: data.length };
  }
  if (data && typeof data === 'object') {
    const paged = data as PagedResult<T>;
    const items = Array.isArray(paged.items) ? paged.items : [];
    const page = Number(paged.page ?? 1);
    const totalPages = Number(paged.totalPages ?? 1) || 1;
    const total = Number(paged.total ?? items.length);
    return { items, page, totalPages, total };
  }
  return { items: [], page: 1, totalPages: 1, total: 0 };
}
