export function safeMasterReturnUrl(value: string | null | undefined): string | null {
  if (!value || /[\u0000-\u001f\\]/.test(value) || value.startsWith('//')) return null;
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    return null;
  }
  if (/[\u0000-\u001f\\]/.test(decoded) || decoded.startsWith('//')) return null;
  return /^\/master(?:\/|\?|$)/.test(decoded) ? value : null;
}

export function movieReservationReturnUrl(value: string): string | null {
  const match = value.match(/^\/movie\/reservations\/([^/?#]+)(?:[?#].*)?$/);
  if (!match) return null;
  let id: string;
  try {
    id = decodeURIComponent(match[1]);
  } catch {
    return null;
  }
  if (!id || id.length > 100 || /[\u0000-\u001f\\/?#]/.test(id)) return null;
  return `/master/movie/history?page=1&pageSize=20&reservationId=${encodeURIComponent(id)}`;
}
