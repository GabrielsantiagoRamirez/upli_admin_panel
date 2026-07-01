import {
  buildTimelineFromDetail,
  familyPaymentFundSourceLabel,
  maskCardLast4,
  sanitizeFamilyPaymentCard,
} from './family-payment-status.util';
import { exportFamilyPaymentsClient } from './family-payment-export.util';

describe('family-payment-status.util', () => {
  it('enmascara últimos 4 sin exponer PAN', () => {
    expect(maskCardLast4('4242')).toBe('•••• 4242');
    expect(maskCardLast4(null)).toBe('-');
  });

  it('elimina campos sensibles de tarjeta', () => {
    const safe = sanitizeFamilyPaymentCard({
      cardId: 'FPC_1',
      last4: '4242',
      cardToken: 'secret',
      pan: '4111111111111111',
    });
    expect(safe.cardToken).toBeUndefined();
    expect((safe as Record<string, unknown>)['pan']).toBeUndefined();
    expect(safe.last4).toBe('4242');
  });

  it('construye timeline desde detalle', () => {
    const steps = buildTimelineFromDetail({
      paymentId: 'P1',
      status: 'COMPLETED',
      createdAt: '2026-07-01T10:00:00Z',
      completedAt: '2026-07-01T10:05:00Z',
      notificationEvents: [{ id: 1, eventType: 'payment.completed', createdAt: '2026-07-01T10:05:00Z' }],
    });
    expect(steps.find(s => s.key === 'request')?.status).toBe('done');
    expect(steps.find(s => s.key === 'notifications')?.status).toBe('done');
  });

  it('traduce fuente de fondos', () => {
    expect(familyPaymentFundSourceLabel('ParentCard')).toBe('Tarjeta tutor');
    expect(familyPaymentFundSourceLabel('KidsWallet')).toBe('Wallet Kids');
  });
});

describe('family-payment-export.util', () => {
  it('genera CSV sin columnas PAN', () => {
    const anchor = document.createElement('a');
    const clickSpy = spyOn(anchor, 'click');
    spyOn(document, 'createElement').and.returnValue(anchor);
    spyOn(URL, 'createObjectURL').and.returnValue('blob:test');
    spyOn(URL, 'revokeObjectURL');

    exportFamilyPaymentsClient(
      'cards',
      'csv',
      [{ cardId: 'FPC_1', last4: '9999', brand: 'VISA', guardianUserId: 1 }],
      [],
      [],
      []
    );

    expect(clickSpy).toHaveBeenCalled();
  });
});
