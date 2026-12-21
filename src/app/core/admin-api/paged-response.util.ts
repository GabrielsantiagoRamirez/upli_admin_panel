import { ApiResponse } from './api-response.models';

export function extractPagedItems<T>(response: ApiResponse<unknown> | null | undefined): T[] {
  const data = response?.value ?? response?.data;
  if (Array.isArray(data)) return data as T[];
  if (data && typeof data === 'object' && Array.isArray((data as { items?: unknown[] }).items)) {
    return (data as { items: T[] }).items;
  }
  return [];
}

export function extractTotalPages(response: ApiResponse<unknown> | null | undefined): number {
  const data = response?.value ?? response?.data;
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const pages = Number((data as { totalPages?: number }).totalPages ?? 1);
    return pages > 0 ? pages : 1;
  }
  return 1;
}
