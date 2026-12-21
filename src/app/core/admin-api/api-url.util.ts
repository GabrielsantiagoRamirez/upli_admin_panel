import { environment } from '../../../environments/environment';

function normalizeBaseApiUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  const withoutApiSuffix = trimmed.replace(/\/api$/i, '');
  return `${withoutApiSuffix}/api/`;
}

export function buildApiUrl(path: string): string {
  const base = normalizeBaseApiUrl(environment.apiUrl);
  const cleanPath = path.replace(/^\/+/, '');
  return `${base}${cleanPath}`;
}
