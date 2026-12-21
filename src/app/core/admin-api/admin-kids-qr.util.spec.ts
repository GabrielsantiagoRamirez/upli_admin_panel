import {
  isKidsQrSessionTerminal,
  kidsQrApprovalStatusLabel,
  kidsQrSessionStatusLabel,
  normalizeKidsQrTake,
} from './admin-kids-qr.util';

describe('admin-kids-qr.util', () => {
  it('limita take al rango 1..500', () => {
    expect(normalizeKidsQrTake(0)).toBe(1);
    expect(normalizeKidsQrTake(84.9)).toBe(84);
    expect(normalizeKidsQrTake(900)).toBe(500);
    expect(normalizeKidsQrTake('desconocido')).toBe(100);
  });

  it('traduce los estados documentados', () => {
    expect(kidsQrSessionStatusLabel(1)).toBe('QR escaneado');
    expect(kidsQrSessionStatusLabel(12)).toBe('Cancelada');
    expect(kidsQrApprovalStatusLabel(0)).toBe('Pendiente');
    expect(kidsQrApprovalStatusLabel(3)).toBe('Expirada');
  });

  it('solo considera terminales los estados sin transición posterior', () => {
    expect(isKidsQrSessionTerminal(6)).toBeFalse();
    expect(isKidsQrSessionTerminal(7)).toBeTrue();
    expect(isKidsQrSessionTerminal(9)).toBeTrue();
    expect(isKidsQrSessionTerminal(10)).toBeTrue();
    expect(isKidsQrSessionTerminal(11)).toBeTrue();
    expect(isKidsQrSessionTerminal(12)).toBeTrue();
  });
});
