import { movieReservationReturnUrl, safeMasterReturnUrl } from './master-navigation.util';

describe('Master navigation security', () => {
  it('acepta únicamente returnUrl internos de Master', () => {
    expect(safeMasterReturnUrl('/master/movie/history?reservationId=10')).toContain('/master/movie/history');
    expect(safeMasterReturnUrl('//evil.example')).toBeNull();
    expect(safeMasterReturnUrl('/master/\\evil.example')).toBeNull();
    expect(safeMasterReturnUrl('/admin/dashboard')).toBeNull();
  });

  it('convierte deep links Movie a una ruta Master segura', () => {
    expect(movieReservationReturnUrl('/movie/reservations/ABC-10'))
      .toBe('/master/movie/history?page=1&pageSize=20&reservationId=ABC-10');
    expect(movieReservationReturnUrl('/movie/reservations/%2F%2Fevil.example')).toBeNull();
  });
});
